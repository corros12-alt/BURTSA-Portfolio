import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const M=require('../web/model.js');
const d=M.empty(),ticker='BBVA.MC',dateOffset=n=>new Date(Date.parse(M.dateToday()+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const buy=(id,day,qty)=>M.validatePurchase({id,ticker,date:day,qty,price:10,fee:0,name:'BBVA',isin:'ES0113211835',type:'Acción',broker:'Test'});
const sale=(id,day,qty)=>M.validateSale({id,ticker,date:day,qty,gross:qty*12,fee:0,broker:'Test'});
d.purchases=[buy('a',dateOffset(-120),100),buy('b',dateOffset(-50),50),buy('c',dateOffset(-30),20)];
d.sales=[sale('s',dateOffset(-40),40),sale('s2',dateOffset(-20),130)];
const exDate=dateOffset(-30),paymentDate=dateOffset(-25);
assert.equal(M.dividendShares(d,ticker,exDate),110); // purchase on ex-date excluded
const eur=M.validateDividendEvent({ticker,symbol:ticker,exDate,paymentDate,currency:'EUR',perShare:.4});
const usd=M.validateDividendEvent({ticker,symbol:ticker,exDate:dateOffset(-35),paymentDate:dateOffset(-24),currency:'USD',perShare:.5,rate:.9,rateDate:dateOffset(-25),rateSource:'BCE'});
const unknown=M.validateDividendEvent({ticker,symbol:ticker,exDate:dateOffset(-36),paymentDate:dateOffset(-23),currency:'HKD',perShare:1});
d.dividendEvents=[eur,usd,unknown];
let restored=M.normalize(JSON.parse(JSON.stringify(d)));
assert.equal(M.positions(restored).length,0); // sold after ex-date still eligible
assert.equal(M.detectedDividends(restored).find(e=>e.id===eur.id).gross,44);
assert.equal(M.detectedDividends(restored).find(e=>e.id===usd.id).gross,49.5);
assert.equal(M.detectedDividends(restored).find(e=>e.id===unknown.id).gross,null);
assert.equal(M.dividendSummary(restored).gross,0); // no unconfirmed fiscal entries
restored.dividends.push(M.validateDividend({id:'pay',ticker,name:'BBVA',type:'Acción',date:paymentDate,gross:44,domestic:8.36,foreign:0,fee:0,eventId:eur.id}));
assert.equal(M.detectedDividends(restored).length,2);
assert.equal(M.dividendSummary(restored).net,35.64);
restored.dividends.push(M.validateDividend({id:'legacy',ticker,name:'BBVA',type:'Acción',date:usd.paymentDate,gross:49,domestic:5,foreign:2,fee:0})); // legacy duplicate suppression
assert.equal(M.detectedDividends(restored).length,1);
restored.dividendEvents.find(e=>e.id===unknown.id).ignored=true;
assert.equal(M.detectedDividends(M.normalize(restored)).length,0);
assert.throws(()=>M.validateDividendEvent({...eur,paymentDate:dateOffset(1)}));
assert.throws(()=>M.normalize({...d,dividendEvents:[eur,eur]}),/duplicado/);
const legacy={...M.empty()};delete legacy.dividendEvents;assert.deepEqual(M.normalize(legacy).dividendEvents,[]);
const code=await readFile(new URL('../dist/server/index.js',import.meta.url),'utf8'),W=(await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))).default;
const orig=globalThis.fetch;let called=0;
globalThis.fetch=async url=>{
 called++;const u=new URL(String(url));assert.equal(u.origin,'https://eodhd.com');assert.equal(u.pathname,'/api/div/BBVA.MC');assert.equal(u.searchParams.get('api_token'),'test-key');assert.equal(u.searchParams.get('fmt'),'json');
 return Response.json([
 {date:exDate,paymentDate,unadjustedValue:.4,value:.2,currency:'EUR'},
 {date:exDate,paymentDate,unadjustedValue:.4,currency:'EUR'}, // exact duplicate
 {date:dateOffset(-22),paymentDate:dateOffset(10),unadjustedValue:.4,currency:'EUR'}, // future
 {date:dateOffset(-19),paymentDate:null,unadjustedValue:.4,currency:'EUR'},
 {date:dateOffset(-18),paymentDate:dateOffset(-15),value:.4,currency:'EUR'}, // adjusted value only: do not infer
 {date:dateOffset(-17),paymentDate:dateOffset(-15),unadjustedValue:.4,currency:''},
 {date:dateOffset(-16),paymentDate:dateOffset(-15),unadjustedValue:.4,currency:'USD'},
 {date:dateOffset(-16),paymentDate:dateOffset(-15),unadjustedValue:.5,currency:'USD'}, // ambiguity
 {date:dateOffset(-14),paymentDate:dateOffset(-10),unadjustedValue:25,currency:'GBp'},
 ]);
};
const req=(patch={},origin='https://burtsa.example')=>new Request('https://burtsa.example/api/market/dividends',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({key:'test-key',symbol:ticker,from:dateOffset(-180),to:dateOffset(-1),...patch})});
try{
 const res=await W.fetch(req()),payload=await res.json();assert.equal(res.status,200);assert.equal(payload.events.length,2);assert.equal(payload.events[0].perShare,.4);assert.equal(payload.events[1].currency,'GBX');assert.equal(payload.skipped,4);
 assert.equal((await W.fetch(req({},'https://unknown.example'))).status,403);
 assert.equal((await W.fetch(req({symbol:'https://test.example'}))).status,400);
 assert.equal((await W.fetch(req({from:dateOffset(-500)}))).status,400);
 assert.equal(called,1);
 globalThis.fetch=async()=>new Response('denied',{status:401});assert.equal((await W.fetch(req())).status,403);
}finally{globalThis.fetch=orig;}
console.log('Historical dividend payments, ex-date holdings, closed positions, native FX, confirmed-only totals, duplicates, backup migration and provider route verified.');
// Exercise actual UI controller in an isolated JS environment with mocked network/storage.
const vm=await import('node:vm');
const Market=require('../web/market.js');globalThis.Burtsa=M;
const Catalog=require('../web/catalog.js');
const storage=new Map(),sample=M.normalize({...d,dividendEvents:[],dividends:[]});let calls=0,used=0;
const ctx=vm.createContext({
 M,Catalog,Market:{...Market,getKey:()=> 'mock-key',readSettings:()=>({budget:20}),usage:()=>({count:used}),dividends:async(sym,from,to)=>{calls++;used++;assert.equal(sym,ticker);assert.ok(from<=exDate&&to>=paymentDate);return {events:[{exDate,paymentDate,currency:'EUR',perShare:.4}],skipped:0};}},
 localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},state:{mode:'real',real:sample},driveGuard:()=>true,driveWritable:()=>true,storeOk:true,view:'dashboard',render(){},renderDividends(){},persist:()=>true,toast(){},$:()=>null,
 data(){return ctx.state.real;},clone(){return JSON.parse(JSON.stringify(ctx.state.real));}
});
vm.runInContext(await readFile(new URL('../web/dividend-auto.js',import.meta.url),'utf8'),ctx);
await vm.runInContext('syncDividends(false)',ctx);
assert.equal(calls,1);assert.equal(M.detectedDividends(ctx.state.real).length,1);assert.equal(M.detectedDividends(ctx.state.real)[0].gross,44);
await vm.runInContext('syncDividends(true)',ctx);assert.equal(calls,1); // daily automatic lookup once per listing
await vm.runInContext('syncDividends(false)',ctx);assert.equal(calls,2);assert.equal(ctx.state.real.dividendEvents.length,1);
ctx.state.mode='demo';await vm.runInContext('syncDividends(false)',ctx);assert.equal(calls,2);
console.log('Controller sync, daily automatic limit, repeat lookup and demo isolation verified.');
