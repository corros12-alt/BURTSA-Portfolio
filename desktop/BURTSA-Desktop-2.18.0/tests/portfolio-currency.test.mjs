import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const require=createRequire(import.meta.url),M=require('../web/model.js');
const day='2026-12-15',oldDay='2026-12-10',ticker='BABA.US';
function buy(id,qty,amount,rate,currency,date=oldDay,fee=0){
 const a=M.operationAmount(amount,currency,rate,date);return M.validatePurchase({id,ticker,date,qty,price:a.eur,fx:a.fx,fee,name:'Alibaba',isin:'',type:'Acción',broker:'Test'});
}
const makeQuote=(marketPrice,currency,rate=null)=>rate===null?{date:day,source:'Google Finance',fetchedAt:day+'T12:00:00Z',price:null,marketPrice,currency}:{date:day,source:'Google Finance',fetchedAt:day+'T12:00:00Z',price:marketPrice*rate,marketPrice,currency,fxRate:rate,fxDate:day};
const d=M.empty();d.purchases=[buy('one',10,100,.9,'USD',oldDay,9),buy('two',20,130,.8,'USD',day,8)];
M.recordQuote(d,ticker,makeQuote(140,'USD'));
let p=M.positions(d)[0];
// 10 x 100 + 20 x 130 + 9/.9 + 8/.8 = 3620 USD.
assert.equal(p.local.cost,3620);assert.equal(p.local.avg,3620/30);assert.equal(p.local.value,4200);
assert.equal(p.local.gain,580);assert.equal(p.local.status,'positive');assert.equal(p.status,'unknown');assert.equal(p.gain,null);assert.equal(M.summary([p]).known,0);
M.recordQuote(d,ticker,makeQuote(140,'USD',.6));p=M.positions(d)[0];assert.equal(p.local.gain,580);assert.equal(p.local.status,'positive');assert.equal(p.status,'negative');assert.ok(p.gain<0);
M.recordQuote(d,ticker,makeQuote(100,'USD'));assert.equal(M.positions(d)[0].local.status,'negative');
M.recordQuote(d,ticker,makeQuote(3620/30,'USD'));assert.equal(M.positions(d)[0].local.status,'neutral');
M.recordQuote(d,ticker,makeQuote(140,'USD'));
// Net entered in euros, fees not deducted twice. FIFO consumes the first five shares.
d.sales=[M.validateSale({id:'s',ticker,date:day,qty:5,gross:M.saleGrossFromEntry(500,3,true),fee:3,broker:''})];
let settled=M.fifo(d).sales[0];assert.equal(settled.gross,503);assert.equal(settled.net,500);assert.equal(settled.cost,454.5);assert.equal(settled.gain,45.5);
p=M.positions(d)[0];assert.equal(p.qty,25);assert.equal(p.local.cost,3115);assert.equal(p.local.avg,124.6);assert.equal(p.local.gain,385);
const legacy=M.empty();legacy.purchases=[buy('legacy',2,90,1,'EUR')];M.recordQuote(legacy,ticker,makeQuote(140,'USD'));p=M.positions(legacy)[0];assert.equal(p.local.avg,null);assert.equal(p.local.gain,null);assert.equal(p.local.status,'unknown');
M.recordQuote(legacy,ticker,{price:100,date:day});p=M.positions(legacy)[0];assert.equal(p.local.currency,'EUR');assert.equal(p.local.avg,90);assert.equal(p.local.gain,20);
const gb=M.empty();gb.purchases=[buy('a',1,5,1.2,'GBP'),buy('b',1,600,.012,'GBX')];M.recordQuote(gb,ticker,makeQuote(700,'GBp'));p=M.positions(gb)[0];assert.equal(p.local.currency,'GBX');assert.equal(p.local.avg,550);assert.equal(p.local.gain,300);
M.recordQuote(d,ticker,{price:100,date:day});p=M.positions(d)[0];assert.equal(p.local.currency,'USD');assert.equal(p.local.quoteCurrency,'EUR');assert.equal(p.local.avg,124.6);assert.equal(p.local.gain,null);
M.clearQuote(d,ticker);p=M.positions(d)[0];assert.equal(p.local.avg,124.6);assert.equal(p.local.price,null);
assert.equal(M.saleGrossFromEntry(500,3,false),500);
console.log('Native weighted average with historical commissions, missing FX, euro/local divergence, FIFO, GBP/GBX, legacy and net EUR proceeds passed.');
// Exercise extracted presentation helpers (no browser persistence or external connections).
const js=await readFile(new URL('../web/app.js',import.meta.url),'utf8');
const ctx=vm.createContext({view:'portfolio',M,esc:String,unit:v=>v+' €',money:v=>v+' €',unitFmt:new Intl.NumberFormat('es-ES',{minimumFractionDigits:2}),quoteMeta:()=> 'Google Finance',statusLabel:{positive:'Beneficio',negative:'Pérdida',neutral:'Equilibrio',unknown:'Sin valoración EUR'},p:null});
vm.runInContext(js.slice(js.indexOf('const localPortfolio='),js.indexOf('function filteredPositions')),ctx);
M.recordQuote(d,ticker,makeQuote(140,'USD'));ctx.p=M.positions(d)[0];assert.match(vm.runInContext('portfolioAverage(p)',ctx),/124,60 USD/);assert.match(vm.runInContext('portfolioQuote(p)',ctx),/140,00 USD/);assert.match(vm.runInContext('localStatusDot(p)',ctx),/positive/);
console.log('Local UI formatting and traffic light passed.');
