import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const require=createRequire(import.meta.url),M=require('../web/model.js');
const day='2026-12-21',ticker='BABA.US';
const quote=(marketPrice,rate=null)=>rate===null
 ?{date:day,source:'Google Finance',fetchedAt:day+'T14:50:00Z',price:null,marketPrice,currency:'USD'}
 :{date:day,source:'Google Finance',fetchedAt:day+'T14:50:00Z',price:marketPrice*rate,marketPrice,currency:'USD',fxRate:rate,fxDate:day,fxSource:'Frankfurter'};

// Caso Alibaba: 71 títulos, coste en EUR conocido, sin precio original en USD.
const d=M.empty();
d.purchases=[M.validatePurchase({id:'baba',ticker,date:'2025-06-02',qty:71,price:138.193239,fee:0,name:'Alibaba Group (ADS)',isin:'',type:'Acción',broker:'Test'})];
M.recordQuote(d,ticker,quote(85.32,.85));
let p=M.positions(d)[0];
assert.equal(p.local.avg,null);assert.equal(p.local.gain,null); // sin precio original en USD
assert.equal(Math.round(p.value*100)/100,5149.06); // 71 × 85,32 × 0,85
assert.equal(p.gain,M.cents(71*85.32*.85-71*138.193239));
assert.ok(p.gain<0&&p.pct<0);assert.equal(p.status,'negative');
assert.equal(p.eurFx.rate,.85);assert.equal(p.eurFx.date,day);assert.equal(p.eurFx.lastKnown,false);
assert.equal(M.summary([p]).known,1);assert.equal(M.summary([p]).gain,p.gain);

// Si la siguiente actualización no obtiene cambio, se valora con el último conocido.
M.recordQuote(d,ticker,quote(90));
p=M.positions(d)[0];
assert.equal(Math.round(p.value*100)/100,5431.5); // 71 × 90 × 0,85
assert.equal(p.eurFx.lastKnown,true);assert.equal(p.eurFx.date,day);
assert.equal(M.summary([p]).known,1);

// El tipo de cambio sobrevive a normalizar (copias/restauraciones) y se deriva
// de cotizaciones convertidas antiguas sin campo fxRates.
const restored=M.normalize(JSON.parse(JSON.stringify(d)));
assert.equal(restored.fxRates.USD.rate,.85);
const legacy=M.normalize({version:1,purchases:d.purchases,sales:[],splits:[],dividends:[],quotes:{[ticker]:M.validateQuote(quote(85.32,.85))},nativeQuotes:{}});
assert.equal(legacy.fxRates.USD.rate,.85);

// Sin ningún cambio conocido: resultado en blanco, sin inventar.
const noFx=M.empty();noFx.purchases=d.purchases;
M.recordQuote(noFx,ticker,quote(85.32));
p=M.positions(noFx)[0];
assert.equal(p.value,null);assert.equal(p.gain,null);assert.equal(p.pct,null);assert.equal(p.status,'unknown');
assert.equal(M.summary([p]).known,0);

// Con precio original en USD conocido: resultado EUR y en divisa conviven.
const known=M.empty();
const a=M.operationAmount(150,'USD',.92,'2025-06-02');
known.purchases=[M.validatePurchase({id:'k',ticker,date:'2025-06-02',qty:10,price:a.eur,fx:a.fx,fee:0,name:'Alibaba',isin:'',type:'Acción',broker:'Test'})];
M.recordQuote(known,ticker,quote(180,.85));
p=M.positions(known)[0];
assert.equal(p.local.gain,300); // (180-150) × 10 USD
assert.equal(p.gain,150); // 10×180×0,85 − 10×150×0,92 = 1530 − 1380
assert.equal(p.status,'positive');

// Totales: la posición extranjera convertida entra en el resumen en EUR.
const mix=M.empty();
mix.purchases=[...d.purchases,M.validatePurchase({id:'bbva',ticker:'BBVA.MC',date:'2025-06-02',qty:200,price:21,fee:0,name:'BBVA',isin:'',type:'Acción',broker:'Test'})];
M.recordQuote(mix,ticker,quote(85.32,.85));
M.recordQuote(mix,'BBVA.MC',{price:21.16,date:day});
const s=M.summary(M.positions(mix));
assert.equal(s.known,2);assert.equal(s.total,2);
assert.equal(s.gain,M.cents((71*85.32*.85-71*138.193239)+32));

// Presentación Mi cartera: resultado EUR principal y detalle en divisa.
const js=await readFile(new URL('../web/app.js',import.meta.url),'utf8');
const ctx=vm.createContext({view:'portfolio',M,esc:String,date:v=>v,unit:v=>v+' €',money:v=>v+' €',signed:v=>(v>0?'+':'')+v+' €',percent:v=>v===null?'—':v.toFixed(2)+' %',unitFmt:new Intl.NumberFormat('es-ES',{minimumFractionDigits:2}),quoteMeta:()=>'Google Finance',statusLabel:{positive:'Beneficio',negative:'Pérdida',neutral:'Equilibrio',unknown:'Sin valoración EUR'},p:null});
vm.runInContext(js.slice(js.indexOf('const localPortfolio='),js.indexOf('function filteredPositions')),ctx);
ctx.p=M.positions(known)[0];
assert.match(vm.runInContext('portfolioGain(p)',ctx),/\+150 €/);
assert.match(vm.runInContext('portfolioGain(p)',ctx),/en USD: \+300,00 USD/);
assert.match(vm.runInContext('portfolioValue(p)',ctx),/cambio 0,85 €\/USD/);
ctx.p=M.positions(d)[0];
assert.match(vm.runInContext('portfolioAverage(p)',ctx),/invertidos · falta precio original en USD/);
console.log('Euro result for foreign positions (Alibaba case, last known FX, no FX, known original price, totals, UI) passed.');
