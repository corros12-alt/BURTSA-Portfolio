'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../web/model.js');
const B=require('../web/backup.js');
const buy=(id,qty,price,day,ticker,fee=0)=>M.validatePurchase({id,ticker,name:ticker==='BBVA.MC'?'BBVA':'Inditex',isin:'',type:'Acción',broker:'Broker A',date:day,qty,price,fee});

// Book with two assets; BBVA has purchases, a sale, a split, dividends
// (recorded and market-detected), an alert, a quote and market links.
let book=M.empty();
book.purchases=[buy('b1',100,10,'2025-01-02','BBVA.MC',1),buy('b2',50,12,'2025-02-02','BBVA.MC'),buy('i1',10,40,'2025-01-15','ITX.MC')];
book.splits=[M.validateSplit({id:'sp1',ticker:'BBVA.MC',date:'2025-03-01',newShares:2,oldShares:1})];
book.sales=[M.validateSale({id:'s1',ticker:'BBVA.MC',date:'2025-06-03',qty:20,gross:500,fee:1,broker:''})];
book.dividends=[M.validateDividend({id:'d1',ticker:'BBVA.MC',name:'BBVA',type:'Acción',isin:'',date:'2025-04-01',gross:25,domestic:2,foreign:0,fee:0,broker:''}),
 M.validateDividend({id:'d2',ticker:'ITX.MC',name:'Inditex',type:'Acción',isin:'',date:'2025-05-01',gross:10,domestic:1,foreign:0,fee:0,broker:''})];
book.dividendEvents=[M.validateDividendEvent({ticker:'BBVA.MC',symbol:'BBVA.MC',exDate:'2025-04-10',paymentDate:'2025-04-15',currency:'EUR',perShare:.3})];
book.alerts=[M.validateAlert({id:'a1',ticker:'BBVA.MC',currency:'EUR',direction:'above',target:15,status:'armed'}),
 M.validateAlert({id:'a2',ticker:'ITX.MC',currency:'EUR',direction:'below',target:30,status:'armed'})];
book.quotes={'BBVA.MC':{price:14,date:'2025-06-10'},'ITX.MC':{price:45,date:'2025-06-10'}};
book.googleLinks={'BBVA.MC':'BME:BBVA','ITX.MC':'BME:ITX'};
book=M.normalize(book);
const before=JSON.stringify(book);

const after=M.deletePosition(book,'BBVA.MC');
assert.equal(JSON.stringify(book),before,'original book untouched');
for(const k of ['purchases','sales','splits','dividends','dividendEvents','alerts'])
 assert.ok(after[k].every(x=>x.ticker!=='BBVA.MC'),k+' of BBVA removed');
assert.deepEqual(after.purchases.map(p=>p.id),['i1']);
assert.deepEqual(after.dividends.map(d=>d.id),['d2'],'other dividend kept');
assert.deepEqual(after.alerts.map(a=>a.id),['a2'],'other alert kept');
assert.equal(after.quotes['BBVA.MC'],undefined,'quote removed');
assert.equal(after.googleLinks['BBVA.MC'],undefined,'market link removed');
assert.equal(after.quotes['ITX.MC'].price,45,'other quote kept');
assert.deepEqual(M.positions(after).map(p=>p.ticker),['ITX.MC'],'only the other position remains');
assert.equal(M.fifo(after).sales.length,0);
// Resulting ledger validates through normalize/FIFO again.
assert.deepEqual(M.normalize(after).purchases.map(p=>p.id),['i1']);

// Ticker is case/space tolerant; unknown or invalid tickers are rejected.
assert.equal(M.deletePosition(book,' bbva.mc ').purchases.length,1);
assert.throws(()=>M.deletePosition(book,'NOPE.MC'),/ya no existe/);
assert.throws(()=>M.deletePosition(book,'!!'),/no válido/);
assert.throws(()=>M.deletePosition(after,'BBVA.MC'),/ya no existe/);

// Deleting the only position leaves a valid empty book.
const sole=M.normalize({...M.empty(),purchases:[buy('only',10,10,'2025-01-02','BBVA.MC')],quotes:{'BBVA.MC':{price:11,date:'2025-06-10'}}});
const emptied=M.deletePosition(sole,'BBVA.MC');
assert.equal(emptied.purchases.length,0);
assert.equal(M.positions(emptied).length,0);

// History reason exists so the pre-delete snapshot is actually stored.
assert.equal(B.HISTORY_REASONS['before-delete-position'],'Antes de borrar una posición');

// UI, loading scripts in browser order in one shared context (the class of
// fault that broke 3.0.6): model.js and backup.js as index.html orders
// them, then the position-row and action code from app.js.
const index=fs.readFileSync('web/index.html','utf8');
assert.ok(index.indexOf('model.js')<index.indexOf('backup.js')&&index.indexOf('backup.js')<index.indexOf('app.js'),'browser script order');
let confirmMsg='',confirmFn=null,toasts=[],commits=[],order=[],snapshotFails=false;
const ctx=vm.createContext({
 console,TextEncoder,TextDecoder,crypto,
 state:{mode:'real'},
 data:()=>book,clone:()=>JSON.parse(JSON.stringify(book)),
 driveAllowsAction:()=>true,driveGuard:()=>true,
 setupWizardAction:()=>false,backupAction:()=>false,alertAction:()=>false,splitAction:()=>false,
 returnsAction:()=>false,simulatorAction:()=>false,extrasAction:()=>false,googleAction:()=>false,
 confirmation:(msg,fn)=>{confirmMsg=msg;confirmFn=fn;},
 snapshotHistory:async reason=>{order.push('snapshot:'+reason);if(snapshotFails)throw Error('No se pudo guardar la instantánea en el historial local.');},
 commit:(next,msg)=>{order.push('commit');commits.push({next,msg});return true;},
 toast:(m,err)=>toasts.push({m,err}),
 esc:v=>String(v??''),date:d=>d,num:new Intl.NumberFormat('es-ES'),money:n=>String(n),unit:n=>String(n),
 operationNative:()=>'',assetCell:p=>p.ticker,localPortfolio:()=>true,lotsOpen:()=>false,lotID:p=>p.ticker,
 statusDot:()=>'',presentPosition:p=>p,marketQuoteDisplay:()=>'',signed:n=>String(n),percent:n=>String(n),
 portfolioAverage:()=>'',portfolioQuote:()=>'',portfolioValue:()=>'',portfolioGain:()=>'',portfolioPct:()=>'',
 localMoney:(n)=>String(n),localSigned:(n)=>String(n),
 pos:()=>ctx.Burtsa.positions(book),
});
ctx.globalThis=ctx;
for(const f of ['model.js','backup.js'])
 vm.runInContext(fs.readFileSync('web/'+f,'utf8'),ctx,{filename:f});
ctx.M=ctx.Burtsa;
const app=fs.readFileSync('web/app.js','utf8');
vm.runInContext(app.slice(app.indexOf('function positionLots('),app.indexOf('function positionTable(')),ctx);
vm.runInContext(app.slice(app.indexOf('function action('),app.indexOf("$('#restoreBackupFile')")),ctx);

const render=vm.runInContext('positionRows(pos())',ctx);
assert.match(render,/data-action="deletePosition" data-id="BBVA\.MC"[^>]*>Borrar<\/button>/,'Borrar button on the BBVA row');
assert.match(render,/data-action="deletePosition" data-id="ITX\.MC"[^>]*>Borrar<\/button>/,'Borrar button on the ITX row');
assert.ok(render.indexOf('>Split</button>')<render.indexOf('>Borrar</button>'),'Borrar sits after Split, at the right end');

// Expanded lots panel: no visual heading (Kepa asked for a slimmer menu),
// but the table keeps its accessible name, and the orphan CSS is gone.
const lots=vm.runInContext('positionLots(pos()[0])',ctx);
assert.ok(!lots.includes('lot-heading'),'no lot-heading in the lots panel');
assert.ok(!/>Lotes abiertos de/.test(lots),'no visible lots heading text');
assert.match(lots,/<table class="lot-table" aria-label="Lotes abiertos de BBVA, ordenadas por fecha">/,'lots table keeps its aria-label');
assert.ok(!fs.readFileSync('web/style.css','utf8').includes('lot-heading'),'orphan lot-heading CSS removed');

(async()=>{
 // Confirmation identifies the asset and the exact counts, and warns it
 // cannot be undone except by restoring the prior snapshot.
 vm.runInContext("action('deletePosition','BBVA.MC')",ctx);
 assert.match(confirmMsg,/posición entera de BBVA \(BBVA\.MC\)/);
 assert.match(confirmMsg,/2 compras, 1 venta y 1 dividendo/);
 assert.match(confirmMsg,/1 split, 1 alerta/);
 assert.match(confirmMsg,/No se puede deshacer salvo restaurando la instantánea previa/);
 assert.match(confirmMsg,/No se tocará ningún otro valor/);
 await confirmFn();
 assert.deepEqual(order,['snapshot:before-delete-position','commit'],'snapshot is taken before committing');
 assert.equal(commits.length,1);
 assert.equal(commits[0].msg,'Posición borrada.');
 assert.deepEqual(commits[0].next.purchases.map(p=>p.id),['i1']);

 // If the prior snapshot cannot be saved, nothing is deleted.
 order=[];commits=[];toasts=[];snapshotFails=true;
 vm.runInContext("action('deletePosition','BBVA.MC')",ctx);
 await confirmFn();
 assert.deepEqual(order,['snapshot:before-delete-position'],'no commit after snapshot failure');
 assert.equal(commits.length,0);
 assert.match(toasts.at(-1).m,/no se ha borrado nada/);
 assert.equal(toasts.at(-1).err,true);
 console.log('Position deletion: whole-position removal (purchases/sales/splits/dividends/events/alerts/quote/links), other assets untouched, Borrar button, counted confirmation and snapshot-first blocking verified.');
})().catch(err=>{console.error(err);process.exitCode=1;});
