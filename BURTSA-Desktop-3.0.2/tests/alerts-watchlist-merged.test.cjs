'use strict';
// Kepa: entre Alertas y Seguimiento se duplicaba. Una sola entrada
// «Seguimiento» en el menú: arriba los valores vigilados con su alerta y
// debajo «Alertas de mi cartera». Crear, editar, pausar, reactivar,
// eliminar, precio manual, resumen del panel y notificaciones se conservan;
// la ruta alerts redirige a seguimiento.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync('web/'+f,'utf8');
const app=read('app.js'),index=read('index.html'),alertsUi=read('alerts-ui.js');

// One menu entry, no alerts section, redirect and notification entry point.
assert.equal((index.match(/data-view="watchlist"/g)||[]).length,1,'one Seguimiento entry');
assert.ok(!index.includes('data-view="alerts"'),'no Alertas entry in the menu');
assert.ok(!index.includes('id="alerts"'),'no alerts section');
assert.ok(index.includes('id="watchlist"'),'watchlist section kept');
assert.match(app,/if\(next==='alerts'\)next='watchlist'/,'alerts route redirects to Seguimiento');
assert.ok(!app.includes('renderAlerts'),'standalone alerts view gone from the render map');
assert.match(app,/BurtsaOpenAlerts=\(\)=>navigate\('watchlist'\)/,'notification click opens Seguimiento');
assert.ok(!alertsUi.includes("btn('Ver alertas','alerts'"),'summary no longer points at the retired view');
assert.ok(alertsUi.indexOf('alerts-ui')<0&&index.indexOf('alerts-ui.js')<index.indexOf('app.js'),'browser script order kept');

// Browser order in one shared context, as index.html loads them.
const M=require('../web/model.js'),day=M.dateToday();
let book=M.empty();
book.purchases.push(M.validatePurchase({id:'buy',ticker:'BBVA.MC',name:'BBVA',type:'Acción',isin:'ES0113211835',broker:'',date:day,qty:10,price:10,fee:0}));
book.alerts=[
 M.validateAlert({id:'watch1',ticker:'AAPL.US',currency:'USD',direction:'below',target:100,status:'armed',watch:{name:'Apple',type:'Acción',isin:'US0378331005',marketName:'Nasdaq (EE. UU.)',currency:'USD'}}),
 M.validateAlert({id:'port1',ticker:'BBVA.MC',currency:'EUR',direction:'above',target:15,status:'armed'}),
 M.validateAlert({id:'port2',ticker:'SAN.MC',currency:'EUR',direction:'above',target:5,status:'triggered',hit:{price:5.2,date:day,detectedAt:day+'T12:00:00Z'}}),
 M.validateAlert({id:'port3',ticker:'TEF.MC',currency:'EUR',direction:'below',target:3,status:'paused'}),
 M.validateAlert({id:'port4',ticker:'IBE.MC',currency:'EUR',direction:'above',target:12,status:'armed'})
];
M.recordQuote(book,'AAPL.US',{price:null,marketPrice:101,currency:'USD',source:'Manual',date:day,fetchedAt:day+'T12:00:00Z'});
M.recordQuote(book,'BBVA.MC',{price:12,date:day});
book=M.normalize(book);
const storageOf=()=>{const map=new Map();return{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};
const watchEl={innerHTML:''};
let confirmText='',confirmFn=null;
const ctx=vm.createContext({console,crypto,URL,TextEncoder,TextDecoder,btoa,atob,M,
 localStorage:storageOf(),sessionStorage:storageOf(),
 state:{mode:'real'},
 data:()=>book,pos:()=>M.positions(book),clone:()=>JSON.parse(JSON.stringify(book)),
 marketAssets:()=>M.trackedAssets(book),allAssets:()=>M.trackedAssets(book),
 commit:(next,msg)=>{book=M.normalize(next);return true;},
 confirmation:(msg,fn)=>{confirmText=msg;confirmFn=fn;},
 toast(){},refreshBusy:false,marketRunMessage:'',marketErrors:{},
 esc:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 btn:(label,action,style='ghost',other='')=>`<button class="button ${style}" data-action="${action}" ${other}>${label}</button>`,
 pageHead:(title,desc,actions='')=>`<div class="page-head"><h1>${title}</h1><p>${desc}</p><div>${actions}</div></div>`,
 assetCell:p=>`<div class="asset-cell"><strong>${p.name}</strong><span>${p.ticker}</span></div>`,
 date:v=>v?v.split('-').reverse().join('/'):'—',marketTime:v=>String(v),
 percent:v=>v==null?'—':(v>0?'+':'')+v.toFixed(2)+' %',
 localMoney:(v,c,unitPrice=false)=>v==null?'—':v.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+(c==='EUR'?'€':c),
 currencyOptions:c=>`<option value="${c}" selected>${c}</option>`,
 field:(label,name,val='',opts='')=>`<label>${label}<input name="${name}" value="${val}" ${opts}></label>`,
 $:s=>s==='#watchlist'?watchEl:null,$$:()=>[]});
ctx.globalThis=ctx;
for(const f of ['secrets.js','notifications.js','model.js','market.js','market-ui.js','catalog.js',
 'google.js','google-ui.js','extras-ui.js','backup.js','qrcode.js','backup-ui.js','alerts-ui.js'])
 vm.runInContext(read(f),ctx,{filename:f});
const run=s=>vm.runInContext(s,ctx);

// Unified render: both lists, every action from the old Alertas view.
run('renderWatchlist()');
const html=watchEl.innerHTML;
assert.ok(html.includes('<h1>Seguimiento</h1>'),'single Seguimiento heading');
assert.ok(html.indexOf('<h2>Mis valores vigilados</h2>')<html.indexOf('<h2>Alertas de mi cartera</h2>'),'watch list first, portfolio alerts second');
for(const text of ['Apple','AAPL.US','BBVA','SAN.MC','TEF.MC','IBE.MC','Alcanzada','Pausada','Sin posición abierta',
 'Valores en seguimiento','Alertas de mi cartera','Objetivos alcanzados'])
 assert.ok(html.includes(text),'shown: '+text);
for(const action of ['addWatch','addAlert','editWatch','editAlert','pauseAlert','rearmAlert','deleteAlert','watchQuote','marketRefresh'])
 assert.ok(html.includes(`data-action="${action}"`),'action kept: '+action);
assert.match(html,/data-action="rearmAlert" data-id="port3" disabled/,'closed-position alert cannot rearm');
assert.ok(!/data-action="addAlert"[^>]*disabled/.test(html),'create alert enabled with open positions');

// Dashboard summary and notification card point at Seguimiento.
const summary=run('alertSummary()');
assert.ok(summary.includes('Seguimiento y alertas')&&summary.includes('data-action="watchlist"'),'summary opens Seguimiento');
assert.ok(run('notificationCard()').includes('se abre BURTSA en Seguimiento'),'notification text updated');

// Pause/reactivate/delete still work from the unified view.
assert.equal(run("alertAction('pauseAlert','port1')"),true);
assert.equal(book.alerts.find(a=>a.id==='port1').status,'paused','portfolio alert paused');
assert.equal(run("alertAction('rearmAlert','port1')"),true);
assert.equal(book.alerts.find(a=>a.id==='port1').status,'armed','portfolio alert rearmed');
assert.equal(run("alertAction('deleteAlert','watch1')"),true);
assert.match(confirmText,/seguimiento/,'watch deletion names the watch entry');
confirmFn();
assert.ok(!book.alerts.some(a=>a.id==='watch1'),'watch entry deleted');
assert.equal(book.alerts.length,4,'portfolio alerts untouched by watch deletion');

// Empty state: both lists explain themselves, create stays available.
book=M.empty();
run('renderWatchlist()');
assert.ok(watchEl.innerHTML.includes('Tu lista de seguimiento está vacía'),'empty watch list');
assert.ok(watchEl.innerHTML.includes('No tienes alertas de cartera'),'empty portfolio alerts');
assert.match(watchEl.innerHTML,/data-action="addAlert" disabled/,'create alert disabled without positions');
assert.ok(watchEl.innerHTML.includes('data-action="addWatch"'),'add watch still available');

console.log('Alertas+Seguimiento merged: one menu entry, watch list plus Alertas de mi cartera, every alert action preserved, summary/notifications rerouted and alerts route redirected.');
