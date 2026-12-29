'use strict';
// Kepa: «Buscar valores» and «Cotizaciones» tabs removed — following a value
// lives in Seguimiento, buying and quotes live in Mi cartera. The catalogue
// picker (Nueva compra / Seguimiento), provider settings and quote refresh
// must keep working, and Vincular now opens as a dialog from Mi cartera.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../web/model.js');
const read=f=>fs.readFileSync('web/'+f,'utf8');
const index=read('index.html'),app=read('app.js'),marketUi=read('market-ui.js'),googleUi=read('google-ui.js');

// Menu and sections: both tabs gone, the rest of the menu intact.
for(const gone of ['data-view="markets"','data-view="quotes"','<section id="markets"','<section id="quotes"','Buscar valores'])
 assert.ok(!index.includes(gone),'index.html without '+gone);
for(const kept of ['data-view="dashboard"','data-view="portfolio"','data-view="watchlist"','data-view="closed"','data-view="settings"'])
 assert.ok(index.includes(kept),'menu keeps '+kept);
assert.ok(!/markets:'|quotes:'Cotizaciones'|markets:renderMarkets|renderGoogleQuotes|renderMarketQuotes/.test(app),'no nav label or render route for the removed views');
assert.ok(!marketUi.includes('renderMarketQuotes')&&!googleUi.includes('renderGoogleQuotes'),'quotes views deleted');
assert.ok(!/navigate\('(markets|quotes)'\)/.test(app+marketUi+googleUi),'nothing navigates to the removed views');

// What must survive: catalogue picker in Nueva compra and Seguimiento,
// provider configuration in Configuración, refresh from Panel/Mi cartera.
assert.match(app,/connectPicker\('buyPicker'/,'Nueva compra keeps the catalogue picker');
assert.match(read('alerts-ui.js'),/connectPicker\('watchPicker'/,'Seguimiento keeps the catalogue picker');
assert.match(googleUi,/function providerCard\(\)/);assert.match(googleUi,/function googleSettingsCard\(\)/);
assert.match(marketUi,/function marketSettingsCard\(/);
assert.equal((app.match(/'Actualizar cotizaciones','marketRefresh'/g)||[]).length,2,'Panel and Mi cartera keep Actualizar cotizaciones');
assert.match(googleUi,/function refreshMarket\(/);assert.match(googleUi,/async function refreshGoogle\(/);
assert.match(marketUi,/async function refreshEODHD\(/);
// Per-asset quote actions moved to the position detail (Ver) in Mi cartera.
for(const a of ["btn('Vincular','googleLink'","btn('Vincular','marketLink'","btn('Actualizar este valor','marketRefreshOne'","btn('Aplicar cambio','manualFX'","goldMarketPage(p)"])
 assert.ok(app.includes(a),'detail keeps '+a);
assert.match(app,/marketErrors\[p\.ticker\]/,'quote error shown in the position row');
assert.equal((app.match(/marketRunMessage\?`<div class="notice"/g)||[]).length,2,'refresh result shown in Panel and Mi cartera');

// Browser order in one shared context: model, market, market-ui, catalog,
// google, google-ui, catalog-ui (same order as index.html).
let book=M.empty();
book.purchases=[M.validatePurchase({id:'b1',ticker:'BBVA.MC',name:'BBVA',type:'Acción',isin:'ES0113211835',broker:'',date:'2026-01-10',qty:10,price:10,fee:0})];
book=M.normalize(book);
const modalEl={open:false},modalTitle={textContent:''},modalBody={innerHTML:''};
const form={onsubmit:null,querySelector:()=>({onchange:null})};
let modalCalls=0,committed=null,navigated=null,toasts=[];
const storage={getItem:()=>null,setItem(){},removeItem(){}};
const ctx=vm.createContext({console,localStorage:storage,sessionStorage:storage,
 state:{mode:'real'},data:()=>book,pos:()=>M.positions(book),
 esc:v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),
 btn:(l,a,st='ghost',other='')=>`<button class="button ${st}" data-action="${a}" ${other}>${l}</button>`,
 $:s=>s==='#modal'?modalEl:s==='#modalTitle'?modalTitle:s==='#modalBody'?modalBody:s==='#marketSearchForm'?form:null,
 modal:(t,b)=>{modalCalls++;modalEl.open=true;modalTitle.textContent=t;modalBody.innerHTML=b;},
 closeModal:()=>{modalEl.open=false;},
 toast:(m,e)=>toasts.push([m,!!e]),
 clone:()=>JSON.parse(JSON.stringify(book)),
 commit:(next,msg)=>{committed={next,msg};book=M.normalize(next);return true;},
 navigate:v=>{navigated=v;},
 num:new Intl.NumberFormat('es-ES'),date:v=>v?v.split('-').reverse().join('/'):'—',
 unit:v=>v==null?'—':v+' €',money:v=>v==null?'—':v+' €'});
ctx.globalThis=ctx;
for(const f of ['model.js','market.js','market-ui.js','catalog.js','google.js','google-ui.js','catalog-ui.js'])
 vm.runInContext(read(f),ctx,{filename:f});
ctx.M=ctx.Burtsa;
const run=s=>vm.runInContext(s,ctx);

// Catalogue picker and provider cards still render after the removal.
assert.match(run("pickerMarkup('buyPicker')"),/Buscar valor/);
assert.match(run('providerCard()'),/Fuente de cotizaciones/);
assert.equal(typeof run('refreshMarket'),'function');
assert.equal(typeof run('connectPicker'),'function');

// Vincular opens a dialog (no tab), re-renders in place while searching.
run("startLink('BBVA.MC')");
assert.equal(modalCalls,1);assert.equal(modalTitle.textContent,'Vincular valor');
assert.match(modalBody.innerHTML,/Vincular BBVA/);
assert.match(modalBody.innerHTML,/id="marketSearchForm"/);
assert.ok(!modalBody.innerHTML.includes('Registrar compra'),'no buy action in the link dialog');
run('renderLinkDialog()');
assert.equal(modalCalls,1,'re-render while open does not call showModal again');
assert.match(modalBody.innerHTML,/Vincular BBVA/);

// Choosing the matching listing links market + Google symbol and returns
// to Mi cartera; a mismatched ISIN is rejected without committing.
run("marketResults=Catalog.search('BBVA').filter(x=>x.googleSymbol==='BME:BBVA')");
assert.equal(run('marketResults.length'),1);
run('chooseMarket(0)');
assert.ok(committed,'link committed');
assert.equal(committed.next.marketLinks['BBVA.MC'].ticker,'BBVA.MC');
assert.equal(committed.next.googleLinks['BBVA.MC'],'BME:BBVA');
assert.equal(modalEl.open,false,'dialog closed after linking');
assert.equal(navigated,'portfolio','back to Mi cartera, not the removed quotes view');
committed=null;toasts=[];
run("startLink('BBVA.MC');marketResults=[{...Catalog.search('BBVA')[0],isin:'ES0000000000'}];chooseMarket(0)");
assert.equal(committed,null,'mismatched ISIN does not commit');
assert.ok(toasts.some(([m,e])=>e&&/no coincide/.test(m)),'mismatch explained');

console.log('Removed Buscar valores + Cotizaciones tabs: menu/sections/routes gone, catalogue picker, provider settings and refresh kept, Vincular dialog links from Mi cartera and rejects ISIN mismatch.');
