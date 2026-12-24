'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../web/model.js');
const buy=(id,qty,price,day='2025-01-02',ticker='BBVA.MC',fee=0)=>M.validatePurchase({id,ticker,name:ticker,isin:'',type:'Acción',broker:'Broker A',date:day,qty,price,fee});
const sale=(id,qty,day='2025-06-03')=>M.validateSale({id,ticker:'BBVA.MC',date:day,qty,gross:qty*20,fee:0,broker:''});
let book=M.empty();book.purchases=[buy('first',10,10),buy('second',20,12,'2025-02-02')];book.sales=[sale('sale',5)];book=M.normalize(book);
const before=JSON.stringify(book),edited=M.replacePurchase(book,'first',{price:8,fee:2,broker:'Broker B',id:'attempted-new-id'});
assert.equal(JSON.stringify(book),before);
assert.equal(edited.purchases.length,2);assert.equal(edited.purchases[0].id,'first');
assert.deepEqual(edited.sales,book.sales);assert.equal(M.fifo(edited).sales[0].allocations[0].purchaseId,'first');
assert.equal(M.fifo(edited).sales[0].gain,59);assert.equal(M.positions(edited)[0].qty,25);
assert.equal(M.positions(edited)[0].cost,281);
assert.equal(M.positions(edited)[0].avg,281/25);
assert.equal(M.annual(edited,2025).realized,59);
assert.throws(()=>M.replacePurchase(book,'unknown',{price:6}),/no existe/);
const one=M.normalize({...M.empty(),purchases:[buy('sole',10,10)],sales:[sale('sold',5)]});
assert.throws(()=>M.replacePurchase(one,'sole',{qty:4}),/suficientes títulos/);
assert.throws(()=>M.replacePurchase(one,'sole',{date:'2025-07-01'}),/suficientes títulos/);
assert.throws(()=>M.replacePurchase(one,'sole',{ticker:'OTHER.MC'}),/No hay compras/);
assert.equal(one.purchases[0].qty,10);
let sp=M.empty();sp.purchases=[buy('split-buy',10,10)];sp.splits=[M.validateSplit({id:'s',ticker:'BBVA.MC',date:'2025-03-01',newShares:2,oldShares:1})];sp=M.normalize(sp);
const e=M.replacePurchase(sp,'split-buy',{qty:15,price:8});assert.equal(e.purchases[0].qty,15);assert.equal(M.positions(e)[0].qty,30);assert.equal(M.positions(e)[0].avg,4);
const foreign=M.operationAmount(100,'USD',.945,'2025-01-02');
let f=M.empty();f.purchases=[M.validatePurchase({...buy('usd',10,foreign.eur,'2025-01-02','BABA.US',5),fx:foreign.fx})];
assert.equal(M.cost(f.purchases[0]),950);
const fxEdit=M.purchaseAmountFromSettlement(10,'USD',1020,5,'2025-01-02',f.purchases[0]);
const fe=M.replacePurchase(f,'usd',{price:fxEdit.eur,fx:fxEdit.fx});assert.equal(M.cost(fe.purchases[0]),1020);assert.ok(Math.abs(fe.purchases[0].fx.amount-101.5/.945)<1e-9);assert.equal(fe.purchases[0].fx.provider,'Calculado');
// Actual UI function bodies run in an isolated presentation fixture.
const source=fs.readFileSync('web/app.js','utf8');
let captured='',title='',message='',form,values,guard=true,commitCount=0,errors=[];
const ctx=vm.createContext({
 M,data:()=>book,driveGuard:()=>guard,closeModal(){},modal:(t,h)=>{title=t;captured=h;},
 state:{mode:'demo'},allAssets:()=>book.purchases,toast:m=>message=m,err:m=>errors.push(m),
 esc:v=>String(v??''),date:d=>d,num:new Intl.NumberFormat('en-US'),money:n=>String(n),unit:n=>String(n),operationNative:()=>'',assetCell:p=>p.ticker,
 localPortfolio:()=>false,lotsOpen:()=>true,lotID:p=>p.ticker,localStatusDot:()=>'',statusDot:()=>'',presentPosition:p=>p,marketQuoteDisplay:()=>'',signed:n=>String(n),percent:n=>String(n),
 btn:(l,a)=>'<button data-action="'+a+'">'+l+'</button>',
 field:(l,n,v)=>'<input name="'+n+'" value="'+v+'">',
 buyCurrencyField:()=>'',buySettlementField:()=>'',fxAmountField:(l,n,v)=>'<input name="'+n+'" value="'+v+'">',pickerMarkup:()=>'',connectPicker(){},
 $:selector=>selector==='#buyForm'?form:{textContent:''},connectBuySettlement:()=>({read:()=>M.purchaseAmountFromSettlement(Number(values.qty),values.currency||'EUR',Number(values.settlement||0),Number(values.fee),values.date)}),unitFmt:new Intl.NumberFormat('en-US'),
 FormData:class{get(k){return values[k]??'';}},clone:()=>JSON.parse(JSON.stringify(book)),commit:(next,msg)=>{book=M.normalize(next);commitCount++;message=msg;return true;}
});
vm.runInContext(source.slice(source.indexOf('function positionLots('),source.indexOf('function positionTable(')),ctx);
vm.runInContext(source.slice(source.indexOf('function purchaseRows('),source.indexOf('function filteredOps(')),ctx);
vm.runInContext(source.slice(source.indexOf('function openPurchaseEditor('),source.indexOf('function openQuote(')),ctx);
const render=vm.runInContext('positionRows(M.positions(data()))',ctx);
assert.match(render,/data-action="editPurchases" data-id="BBVA.MC"/);
assert.match(render,/data-action="edit" data-id="first"/);assert.match(render,/data-action="edit" data-id="second"/);
// The selection list also includes lots that are fully sold.
book=M.normalize({...book,sales:[sale('sale',10)]});
vm.runInContext("openPurchaseEditor('BBVA.MC')",ctx);
assert.match(title,/Editar compras/);assert.match(captured,/data-id="first"/);assert.match(captured,/data-id="second"/);assert.match(captured,/data-action="delete" data-id="first"/);
// Editing uses the original (10), not the remaining (0).
form={ticker:{addEventListener(){}},onsubmit:null};
values={...book.purchases[0],settlement:71,fee:1,currency:'EUR',quote:''};
vm.runInContext("openBuy('first')",ctx);
assert.equal(title,'Editar compra');assert.match(captured,/name="qty" value="10"/);assert.ok(!captured.includes('name="price"'));assert.match(captured,/Precio unitario calculado/);
form.onsubmit({preventDefault(){}});
assert.equal(commitCount,1);assert.equal(book.purchases.length,2);assert.equal(book.purchases[0].id,'first');assert.equal(book.purchases[0].price,7);
assert.equal(M.fifo(book).sales[0].gain,129);assert.equal(message,'Compra actualizada.');
values={...values,qty:1};
const invalidBefore=JSON.stringify(book);book=M.normalize({...book,sales:[sale('sale',30)]});
const fullySold=JSON.stringify(book);vm.runInContext("openBuy('first')",ctx);form.onsubmit({preventDefault(){}});
assert.equal(commitCount,1);assert.equal(JSON.stringify(book),fullySold);assert.match(errors.at(-1),/suficientes títulos/);
guard=false;captured='unchanged';vm.runInContext("openPurchaseEditor('BBVA.MC')",ctx);assert.equal(captured,'unchanged');
console.log('Purchase editing: UI routes, original/closed lots, ID preservation, recalculation FIFO, FX, splits, invalid changes and Drive gate verified.');
