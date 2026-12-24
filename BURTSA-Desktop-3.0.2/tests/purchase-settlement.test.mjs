import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const require=createRequire(import.meta.url),M=require('../web/model.js');globalThis.Burtsa=M;
const Import=require('../web/import.js');
const day='2026-12-15',oldDay='2026-12-10',ticker='BABA.US';
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' != '+expected);
// Legacy purchases recorded with the old form keep their original price.
const make=(id,qty,amount,rate,fee,date=oldDay,currency='USD')=>{
 const s=M.operationAmount(amount,currency,rate,date);
 return M.validatePurchase({id,ticker,date,qty,price:s.eur,fx:s.fx,fee,name:'Alibaba',isin:'',type:'Acción',broker:'Test'});
};
let d=M.empty();d.purchases=[make('a',100,125,.92,5),make('b',50,120,.9,3,day)];
near(M.cost(d.purchases[0]),11505);near(M.cost(d.purchases[1]),5403);
near(d.purchases[0].fx.rate,.92);assert.equal(d.purchases[0].fx.amount,125);
const p=M.positions(d)[0];near(p.cost,16908);near(p.local.avg,(12500+6000+5/.92+3/.9)/150);
M.recordQuote(d,ticker,{price:null,date:day,source:'Google Finance',fetchedAt:day+'T12:00:00Z',marketPrice:140,currency:'USD'});assert.equal(M.positions(d)[0].local.status,'positive');
d.sales=[M.validateSale({id:'s',ticker,date:day,qty:120,gross:M.saleGrossFromEntry(15954,6,true),fee:6,broker:''})];
let sale=M.fifo(d).sales[0];near(sale.net,15954);near(sale.cost,13666.2);near(sale.gain,2287.8);near(M.annual(d,2026).realized,2287.8);
let remaining=M.positions(d)[0];near(remaining.cost,3241.8);near(remaining.qty,30);
const saved=M.normalize(JSON.parse(JSON.stringify(d)));near(M.cost(saved.purchases[0]),11505);
// New form: shares + total paid in euros (fee included) only. The unit
// price is derived and the cost matches the old form exactly.
const euro=M.purchaseAmountFromSettlement(10,'EUR',122,2,day);assert.deepEqual(euro,{eur:12,fx:null,total:122});
const nvda=M.purchaseAmountFromSettlement(100,'USD',19500,0,day);near(nvda.eur,195);assert.equal(nvda.fx,null);near(nvda.total,19500);
const sameAsLegacy=M.purchaseAmountFromSettlement(100,'USD',11505,5,oldDay);near(sameAsLegacy.eur,115);assert.equal(sameAsLegacy.fx,null);
const noFee=M.purchaseAmountFromSettlement(10,'USD',180,0,day,null,{rate:.9,date:day});near(noFee.eur,18);near(noFee.fx.amount,20);assert.equal(noFee.fx.provider,'Calculado');
const staleRate=M.purchaseAmountFromSettlement(10,'USD',180,0,day,null,{rate:.9,date:oldDay});assert.equal(staleRate.fx,null);
const fractionalRate=((88.36-.98)/2.75)/35.27;
const fractionalFx=M.purchaseAmountFromSettlement(2.75,'CHF',88.36,.98,day,null,{rate:fractionalRate,date:day});
const fractional=M.validatePurchase({id:'f',ticker,date:day,qty:2.75,price:fractionalFx.eur,fx:fractionalFx.fx,fee:.98,name:'Alibaba',isin:'',type:'Acción',broker:'Test'});
near(M.cost(fractional),88.36);near(fractional.fx.amount,35.27);
assert.throws(()=>M.purchaseAmountFromSettlement(10,'USD',0,0,day),/importe total pagado/);
assert.throws(()=>M.purchaseAmountFromSettlement(10,'USD',4,4,day),/mayor que la comisión/);
assert.throws(()=>M.purchaseAmountFromSettlement(0,'USD',100,0,day),/títulos/);
const priorFx=M.operationAmount(125,'USD',.92,oldDay,{source:'reference',provider:'BCE',rateDate:oldDay});
const legacy={...d.purchases[0],price:priorFx.eur,fx:priorFx.fx};
const unchanged=M.purchaseAmountFromSettlement(100,'USD',M.cost(legacy),5,oldDay,legacy);assert.equal(unchanged.fx.source,'reference');assert.equal(unchanged.fx.amount,125);
const changed=M.purchaseAmountFromSettlement(100,'USD',11510,5,oldDay,legacy);assert.equal(changed.fx.provider,'Calculado');near(changed.fx.rate,.92);near(changed.fx.amount,115.05/.92);near(changed.total,11510);
// Derived effective rate and original price survive the existing CSV format.
let rows;const ctx=vm.createContext({M,csvNum:v=>v==null?'':String(Math.round(v*1e8)/1e8).replace('.',','),csv:(_n,r)=>rows=r,state:{mode:'real'}});
vm.runInContext(await readFile(new URL('../web/sales-ui.js',import.meta.url),'utf8'),ctx);ctx.purchases=[...d.purchases,fractional];ctx.sales=[sale];vm.runInContext("exportOperations(purchases,sales,'test')",ctx);
const imported=Import.prepare(M,M.empty(),rows);assert.deepEqual(imported.errors,[]);near(M.cost(imported.next.purchases.find(x=>x.fx.currency==='CHF')),88.36);near(M.fifo(imported.next).sales[0].gain,2287.8);
// Regression (NVIDIA, 2026-12-24): a stored original price of 40 USD next
// to 195 EUR implies an absurd 4.875 EUR/USD rate. Editing must drop it
// when the known rate around that date is 0.9365, never keep both prices.
const nvdaDay='2026-12-24',knownUsd={rate:.9365,date:'2026-12-23'};
const bogus=M.validatePurchase({id:'nvda',ticker:'NVDA.US',date:nvdaDay,qty:100,price:195,fee:0,name:'NVIDIA',isin:'',type:'Acción',broker:'',fx:{currency:'USD',amount:40,rate:4.875,rateDate:nvdaDay,source:'manual'}});
const dropped=M.purchaseAmountFromSettlement(100,'USD',19500,0,nvdaDay,bogus,knownUsd);
near(dropped.eur,195);assert.equal(dropped.fx,null);near(dropped.total,19500);
let nvdaBook=M.empty();nvdaBook.purchases=[bogus];nvdaBook.fxRates={USD:knownUsd};
const cleaned=M.normalize(JSON.parse(JSON.stringify(nvdaBook)));
assert.equal(cleaned.purchases[0].fx,undefined);near(M.cost(cleaned.purchases[0]),19500);near(cleaned.purchases[0].price,195);
const replaced=M.replacePurchase({...M.empty(),purchases:[bogus]},'nvda',{price:dropped.eur,fx:dropped.fx,fee:0,qty:100,date:nvdaDay});
assert.equal(replaced.purchases[0].fx,undefined);near(M.cost(replaced.purchases[0]),19500);
// A coherent previous 40 USD purchase edited to a 19,500 EUR total: with
// no rate for the exact purchase date the original price is dropped; with
// one, it is derived coherently and marked calculated.
const prior40=M.validatePurchase({id:'nvda40',ticker:'NVDA.US',date:nvdaDay,qty:100,price:40*.9365,fee:0,name:'NVIDIA',isin:'',type:'Acción',broker:'',fx:{currency:'USD',amount:40,rate:.9365,rateDate:'2026-12-23',source:'reference',provider:'BCE'}});
const noExact=M.purchaseAmountFromSettlement(100,'USD',19500,0,nvdaDay,prior40,null);
near(noExact.eur,195);assert.equal(noExact.fx,null);
const withExact=M.purchaseAmountFromSettlement(100,'USD',19500,0,nvdaDay,prior40,{rate:.9365,date:nvdaDay});
near(withExact.fx.amount,195/.9365);assert.equal(withExact.fx.provider,'Calculado');near(withExact.fx.amount*withExact.fx.rate,195);
const appSource=await readFile(new URL('../web/app.js',import.meta.url),'utf8'),fxSource=await readFile(new URL('../web/fx-ui.js',import.meta.url),'utf8');
assert.ok(!appSource.includes("fxAmountField('Precio unitario'"));assert.match(appSource,/Precio unitario calculado/);assert.match(fxSource,/name="settlement"[^>]*required/);
console.log('Shares+total entry, derived unit price, no double commission, calculated original FX only with a known same-date rate, legacy edit, FIFO, validation, CSV roundtrip and simplified form verified.');
