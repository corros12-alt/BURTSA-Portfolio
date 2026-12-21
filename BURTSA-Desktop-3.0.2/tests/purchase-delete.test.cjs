'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../web/model.js');
const buy=(id,qty,price,day='2025-01-02',ticker='BBVA.MC',fee=0)=>M.validatePurchase({id,ticker,name:ticker,isin:'',type:'Acción',broker:'Broker A',date:day,qty,price,fee});
const sale=(id,qty,day='2025-06-03')=>M.validateSale({id,ticker:'BBVA.MC',date:day,qty,gross:qty*20,fee:0,broker:''});

// Delete one lot without sales: position and weighted average recalculated.
let book=M.empty();
book.purchases=[buy('first',10,10,'2025-01-02','BBVA.MC',1),buy('second',20,12,'2025-02-02'),buy('other',5,30,'2025-02-03','ITX.MC')];
book.dividends=[M.validateDividend({id:'div',ticker:'BBVA.MC',name:'BBVA',type:'Acción',isin:'',date:'2025-04-01',gross:25,domestic:2,foreign:0,fee:0,broker:''})];
book.alerts=[M.validateAlert({id:'alert',ticker:'BBVA.MC',currency:'EUR',direction:'above',target:15,status:'armed'})];
book=M.normalize(book);
const before=JSON.stringify(book);
const after=M.deletePurchase(book,'first');
assert.equal(JSON.stringify(book),before); // original untouched
assert.deepEqual(after.purchases.map(p=>p.id),['second','other']);
const pos=M.positions(after).find(p=>p.ticker==='BBVA.MC');
assert.equal(pos.qty,20);assert.equal(pos.cost,240);assert.equal(pos.avg,12);
assert.deepEqual(after.dividends,book.dividends);
assert.deepEqual(after.alerts,book.alerts);
assert.deepEqual(after.sales,book.sales);

// Deleting the only purchase removes the position entirely.
const sole=M.normalize({...M.empty(),purchases:[buy('sole',10,10)]});
const empty=M.deletePurchase(sole,'sole');
assert.equal(empty.purchases.length,0);
assert.equal(M.positions(empty).length,0);

// Unknown id is rejected.
assert.throws(()=>M.deletePurchase(book,'unknown'),/no existe/);

// Blocked when a sale depends on the purchase being deleted.
const sold=M.normalize({...M.empty(),purchases:[buy('only',10,10)],sales:[sale('sold',5)]});
assert.throws(()=>M.deletePurchase(sold,'only'),/No se puede eliminar esta compra: .*suficientes títulos|No se puede eliminar esta compra: No hay compras/);
assert.equal(sold.purchases.length,1);assert.equal(sold.sales.length,1);
// ...but deleting a later lot that the sale does not need is allowed and FIFO recalculates.
const two=M.normalize({...M.empty(),purchases:[buy('a',10,10),buy('b',10,12,'2025-02-02')],sales:[sale('s',5)]});
const twoAfter=M.deletePurchase(two,'b');
assert.equal(M.positions(twoAfter)[0].qty,5);
assert.equal(M.fifo(twoAfter).sales[0].allocations[0].purchaseId,'a');
assert.equal(M.fifo(twoAfter).sales[0].gain,50);
// Deleting the lot the sale consumed first is blocked if the remaining
// purchases cannot cover the sale on its date.
const late=M.normalize({...M.empty(),purchases:[buy('early',10,10),buy('late',10,12,'2025-07-01')],sales:[sale('s2',5)]});
assert.throws(()=>M.deletePurchase(late,'early'),/No se puede eliminar esta compra/);

// Blocked when a split would be left without prior purchases.
let sp=M.empty();sp.purchases=[buy('split-buy',10,10)];
sp.splits=[M.validateSplit({id:'sp',ticker:'BBVA.MC',date:'2025-03-01',newShares:2,oldShares:1})];
sp=M.normalize(sp);
assert.throws(()=>M.deletePurchase(sp,'split-buy'),/No se puede eliminar esta compra: No hay compras/);
assert.equal(sp.purchases.length,1);assert.equal(sp.splits.length,1);

// UI: Eliminar button next to Editar in the lot panel and in the editor list.
const source=fs.readFileSync('web/app.js','utf8');
let captured='',title='';
const ctx=vm.createContext({
 M,data:()=>book,driveGuard:()=>true,closeModal(){},modal:(t,h)=>{title=t;captured=h;},
 esc:v=>String(v??''),date:d=>d,num:new Intl.NumberFormat('en-US'),money:n=>String(n),unit:n=>String(n),operationNative:()=>'',assetCell:p=>p.ticker,
 localPortfolio:()=>false,lotsOpen:()=>true,lotID:p=>p.ticker,localStatusDot:()=>'',statusDot:()=>'',presentPosition:p=>p,marketQuoteDisplay:()=>'',signed:n=>String(n),percent:n=>String(n),
 btn:(l,a)=>'<button data-action="'+a+'">'+l+'</button>'
});
vm.runInContext(source.slice(source.indexOf('function positionLots('),source.indexOf('function positionTable(')),ctx);
vm.runInContext(source.slice(source.indexOf('function purchaseRows('),source.indexOf('function filteredOps(')),ctx);
vm.runInContext(source.slice(source.indexOf('function openPurchaseEditor('),source.indexOf('function openQuote(')),ctx);
const render=vm.runInContext('positionRows(M.positions(data()))',ctx);
assert.match(render,/data-action="edit" data-id="first"/);
assert.match(render,/data-action="delete" data-id="first"/);
assert.match(render,/data-action="delete" data-id="second"/);
vm.runInContext("openPurchaseEditor('BBVA.MC')",ctx);
assert.match(title,/Editar compras/);
assert.match(captured,/data-action="delete" data-id="first"/);
assert.match(captured,/modificar o eliminar/);
console.log('Purchase deletion: lot removal, sole-position removal, sale/split blocking, untouched sales/dividends/alerts and Eliminar buttons verified.');
