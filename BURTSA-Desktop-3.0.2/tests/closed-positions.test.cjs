'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../web/model.js'),R=require('../web/returns.js');
const buy=(id,ticker,date,qty,price,fee=0)=>M.validatePurchase({id,ticker,name:ticker,type:'Acción',isin:'',broker:'',date,qty,price,fee});
const sale=(id,ticker,date,qty,gross,fee=0)=>M.validateSale({id,ticker,date,qty,gross,fee,broker:''});
const div=(id,ticker,date,gross,domestic=0,foreign=0,fee=0)=>M.validateDividend({id,ticker,name:ticker,date,gross,domestic,foreign,fee});

let d=M.empty();
d.purchases=[
 buy('a1','AAA','2023-01-01',100,10,5),buy('a2','AAA','2024-01-01',50,12,5),
 buy('b1','BBB','2023-01-01',10,10,2),
 buy('c1','CCC','2022-01-10',10,20),buy('c2','CCC','2026-01-10',5,30),
 buy('d1','DDD','2021-01-01',10,10),buy('d2','DDD','2023-01-01',10,10),
 buy('e1','EEE','2024-01-01',100,10),
 buy('s1','SPLIT','2023-01-01',103,10)
];
d.sales=[
 sale('as1','AAA','2024-02-01',80,1200,4),sale('as2','AAA','2025-01-15',70,1050),
 sale('bs1','BBB','2023-07-01',10,90,3),
 sale('cs1','CCC','2022-06-01',10,300),
 sale('ds1','DDD','2021-06-01',10,150),sale('ds2','DDD','2023-06-01',10,50),
 sale('es1','EEE','2024-06-01',10,150),
 sale('ss1','SPLIT','2024-07-01',10,1200)
];
d.dividends=[div('av','AAA','2024-03-01',100,19,10,1),div('bv','BBB','2024-05-01',10,1,1),div('zv','DIVONLY','2024-05-01',5,1)];
d.splits=[M.validateSplit({id:'rs',ticker:'SPLIT',date:'2024-04-01',newShares:1,oldShares:10,cashQty:.3,cashNet:36,cashDate:'2024-06-01'})];
M.recordQuote(d,'CCC',{price:40,date:M.dateToday()});
d=M.normalize(d);
const before=JSON.stringify(d),rows=R.closedPositions(M,d);
assert.equal(JSON.stringify(d),before,'closedPositions does not mutate the book');

// AAA: two buys, a partial sale, a dividend, then the closing sale in 2025.
const a=rows.find(r=>r.ticker==='AAA');
assert.equal(a.firstBuy,'2023-01-01');assert.equal(a.lastSale,'2025-01-15');assert.equal(a.closeYear,'2025');
assert.equal(a.purchaseCount,2);assert.equal(a.saleCount,2);
assert.equal(a.invested,1610);assert.equal(a.netSales,2246);assert.equal(a.realized,636);
assert.equal(a.dividend,70);assert.equal(a.total,706);assert.equal(a.pct,706/1610*100);
assert.equal(a.reopened,false);assert.equal(a.currentlyOpen,false);

// BBB: loss, with a dividend paid after the closing sale still in its cycle.
const b=rows.find(r=>r.ticker==='BBB');
assert.equal(b.invested,102);assert.equal(b.netSales,87);assert.equal(b.realized,-15);
assert.equal(b.dividend,8);assert.equal(b.total,-7);assert.ok(b.pct<0);

// CCC: sold out in 2022 and rebought; the closed cycle is history and the
// open rebuy (with its latent gain) stays only in Mi cartera.
const c=rows.find(r=>r.ticker==='CCC');
assert.equal(c.closeYear,'2022');assert.equal(c.invested,200);assert.equal(c.realized,100);assert.equal(c.total,100);
assert.equal(c.reopened,true);assert.equal(c.currentlyOpen,true);
const open=M.positions(d).find(p=>p.ticker==='CCC');
assert.equal(open.qty,5);assert.equal(open.gain,50,'latent gain lives in the open position, not the closed row');

// DDD: two separate closed cycles, one gain and one loss.
const dd=rows.filter(r=>r.ticker==='DDD');
assert.equal(dd.length,2);
assert.deepEqual(dd.map(r=>[r.closeYear,r.realized]).sort(),[['2021',50],['2023',-50]]);

// SPLIT: fractional cash settlement plus final sale close the cycle.
const s=rows.find(r=>r.ticker==='SPLIT');
assert.equal(s.invested,1030);assert.equal(s.netSales,1236);assert.equal(s.realized,206);assert.equal(s.total,206);

// Partial sale of a still-open position and dividend-only assets are excluded.
assert.ok(!rows.some(r=>r.ticker==='EEE'),'partial sale is not a closed position');
assert.ok(!rows.some(r=>r.ticker==='DIVONLY'),'dividend-only asset is not a closed position');
assert.equal(rows.length,6);
assert.equal(rows[0].ticker,'AAA','most recently closed first');
assert.deepEqual(R.closedPositions(M,M.normalize(M.empty())),[],'empty book, no closed positions');

// Wiring: sidebar entry next to Rentabilidad, its section and render route.
const index=fs.readFileSync('web/index.html','utf8'),app=fs.readFileSync('web/app.js','utf8');
assert.ok(index.indexOf('data-view="returns"')<index.indexOf('data-view="closed"')&&index.indexOf('data-view="closed"')<index.indexOf('data-view="evolution"'),'Posiciones cerradas sits in the left menu after Rentabilidad');
assert.match(index,/<section id="closed" class="view" hidden><\/section>/);
assert.match(app,/closed:'Posiciones cerradas'/);assert.match(app,/closed:renderClosed/);
assert.ok(index.indexOf('returns.js')<index.indexOf('returns-ui.js')&&index.indexOf('returns-ui.js')<index.indexOf('app.js'),'browser script order');

// UI in browser order in one shared context: model, returns, returns-ui.
const els={};const el=id=>els[id]??={innerHTML:'',value:'',onchange:null,oninput:null};
let book=d;
const ctx=vm.createContext({console,state:{mode:'real'},data:()=>book,
 $:s=>el(s),esc:v=>String(v??''),money:v=>v==null?'—':v.toFixed(2)+' €',
 signed:v=>v==null?'—':(v>0?'+':'')+v.toFixed(2)+' €',percent:v=>v==null?'—':(v>0?'+':'')+v.toFixed(2)+' %',
 date:v=>v?v.split('-').reverse().join('/'):'—',assetCell:r=>'<b>'+r.name+'</b> '+r.ticker,
 pageHead:(t,sub)=>'<h1>'+t+'</h1><p>'+sub+'</p>',btn:(l,a)=>'<button data-action="'+a+'">'+l+'</button>'});
ctx.globalThis=ctx;
for(const f of ['model.js','returns.js','returns-ui.js'])
 vm.runInContext(fs.readFileSync('web/'+f,'utf8'),ctx,{filename:f});
ctx.M=ctx.Burtsa;
vm.runInContext('renderClosed()',ctx);
assert.match(els['#closed'].innerHTML,/Posiciones cerradas/);
assert.match(els['#closed'].innerHTML,/Ejercicio de cierre/);
let html=els['#closedResults'].innerHTML;
assert.match(html,/Histórico de posiciones cerradas/);
assert.match(html,/AAA/);assert.match(html,/\+636\.00 €/,'AAA plusvalía realizada');
assert.match(html,/BBB/);assert.match(html,/-15\.00 €/,'BBB minusvalía realizada');
assert.match(html,/Recomprada: la posición actual sigue en Mi cartera/);
assert.ok(!/>EEE</.test(html),'open partial position not listed');
// Filter by closing year: 2022 shows only the CCC cycle.
els['#closedYear'].onchange({target:{value:'2022'}});
html=els['#closedResults'].innerHTML;
assert.match(html,/CCC/);assert.ok(!/>AAA</.test(html));assert.match(html,/Cerradas en 2022/);
assert.match(html,/\+100\.00 €/);
// Empty state is explicit, with no table.
book=M.normalize(M.empty());vm.runInContext("closedYear='all';closedSearch='';renderClosed()",ctx);
html=els['#closedResults'].innerHTML;
assert.match(html,/Aún no hay posiciones cerradas/);assert.ok(!html.includes('<table'));

// Bands: mode and informational Drive bands only on Panel principal, while
// conflict and read-only lock stay visible in every view. Browser order:
// extras-ui, backup-ui, then renderBanner extracted from app.js (loaded last).
const endpoint='https://script.google.com/macros/s/abcdefghijklmnopqrstuvwxyz/exec',folderId='test-private-folder-id';
let prefs={endpoint,folderId,enabled:true,enabledAt:'2026-01-01T00:00:00.000Z',last:'2026-12-29T10:00:00.000Z'},key='a'.repeat(64);
const Base=require('../web/backup.js');
const B={...Base,settings:()=>({...prefs}),token:()=>key};
const modeBanner={hidden:false,innerHTML:'',className:''},driveGate={hidden:true,innerHTML:'',className:''};
const bctx=vm.createContext({console,BurtsaBackup:B,M,state:{mode:'real',real:d},ledgerTrusted:true,
 view:'portfolio',loadError:'',$:s=>s==='#modeBanner'?modeBanner:s==='#driveGate'?driveGate:null,$$:()=>[],
 toast(){},esc:v=>String(v??''),btn:(l,a,st='ghost')=>`<button class="button ${st}" data-action="${a}">${l}</button>`,marketTime:v=>String(v)});
bctx.globalThis=bctx;
vm.runInContext(fs.readFileSync('web/extras-ui.js','utf8'),bctx);
vm.runInContext(fs.readFileSync('web/backup-ui.js','utf8'),bctx);
vm.runInContext(app.slice(app.indexOf('function renderBanner('),app.indexOf('function metrics(')),bctx);
const brun=s=>vm.runInContext(s,bctx);
// Mode band: hidden outside dashboard, shown on it, load error everywhere.
brun('renderBanner()');assert.equal(modeBanner.hidden,true,'mode band hidden in Mi cartera');assert.equal(modeBanner.innerHTML,'');
bctx.view='dashboard';brun('renderBanner()');
assert.equal(modeBanner.hidden,false);assert.match(modeBanner.innerHTML,/Cartera personal/);assert.match(modeBanner.innerHTML,/Datos guardados en este PC/);
bctx.view='closed';brun('renderBanner()');assert.equal(modeBanner.hidden,true,'mode band hidden in Posiciones cerradas');
bctx.loadError='No se pudo leer la cartera local.';brun('renderBanner()');
assert.equal(modeBanner.hidden,false,'load error stays visible in every view');assert.match(modeBanner.innerHTML,/No se pudo leer/);
bctx.loadError='';
// Drive band, connected and healthy: dashboard only.
brun('driveProof=configuredDrive();drivePhase="ready";backupConflictInfo=null');
bctx.view='portfolio';brun('renderDriveGate()');
assert.equal(driveGate.hidden,true,'informational Drive band hidden outside dashboard');assert.equal(driveGate.innerHTML,'');
bctx.view='dashboard';brun('renderDriveGate()');
assert.equal(driveGate.hidden,false);assert.match(driveGate.innerHTML,/Google Drive conectado/);assert.match(driveGate.innerHTML,/Última copia confirmada/);
// Conflict: visible wherever Kepa is, with its resolve action.
brun("backupConflictInfo={createdAt:'2026-12-29T09:00:00.000Z',data:{purchases:[],sales:[],dividends:[]}}");
bctx.view='portfolio';brun('renderDriveGate()');
assert.equal(driveGate.hidden,false,'conflict warning visible outside dashboard');
assert.match(driveGate.innerHTML,/guardado en pausa/);assert.match(driveGate.innerHTML,/Resolver conflicto/);
brun('backupConflictInfo=null');
// Read-only lock and checking: visible everywhere in the personal portfolio.
brun('driveProof=null;drivePhase="locked"');brun('renderDriveGate()');
assert.equal(driveGate.hidden,false,'read-only lock visible outside dashboard');
assert.match(driveGate.innerHTML,/solo lectura/);
brun('drivePhase="checking"');brun('renderDriveGate()');
assert.equal(driveGate.hidden,false,'checking/read-only state visible outside dashboard');
assert.match(driveGate.innerHTML,/Comprobando Google Drive/);
// In demo, the not-connected nag is informational: dashboard only.
bctx.state.mode='demo';brun('drivePhase="locked"');brun('renderDriveGate()');
assert.equal(driveGate.hidden,true,'demo Drive nag hidden outside dashboard');
bctx.view='dashboard';brun('renderDriveGate()');
assert.equal(driveGate.hidden,false);assert.match(driveGate.innerHTML,/Conecta Google Drive/);

console.log('Closed positions: cycles (gain, loss+late dividend, rebuy without latent duplication, two cycles, split cash), partial/dividend-only exclusion, year filter, empty state, sidebar wiring, and dashboard-only bands with conflict/lock always visible passed.');
