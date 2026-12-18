import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const require=createRequire(import.meta.url);
globalThis.Burtsa=require('../web/model.js');globalThis.Market=require('../web/market.js');globalThis.Catalog=require('../web/catalog.js');const C=Catalog,G=require('../web/google.js');
assert.equal(C.european.length,27);
for(const [q,market,symbol] of [['Ferrari','BIT','BIT:RACE'],['Enel','BIT','BIT:ENEL'],['Siemens','ETR','ETR:SIE'],['Sanofi','EPA','EPA:SAN'],['Nestle','SWX','SWX:NESN'],['Novo Nordisk','CPH','CPH:NOVO-B'],['Vodafone','LON','LON:VOD'],['Orlen','WSE','WSE:PKN'],['Ignitis','VSE','VSE:IGN1L']]){
 const row=C.search(q,market).find(x=>x.googleSymbol===symbol);assert.ok(row,q);assert.equal(G.link({ticker:row.ticker,type:row.type,isin:row.isin},Burtsa.empty()),symbol);assert.equal(row.price,null);
}
assert.ok(!C.search('SAN','EPA').some(x=>x.googleSymbol==='BME:SAN'));
assert.ok(C.search('SAN','BME').some(x=>x.googleSymbol==='BME:SAN'));
assert.equal(C.search('Equinor','OSL')[0].googleSymbol,'');
assert.equal(G.link({ticker:'EQNR.OL',type:'Acción'},Burtsa.empty()),'');
assert.equal(C.search('OTP','BUD')[0].googleSymbol,'');
assert.equal(C.search('IT0003132476','BIT')[0].googleSymbol,'BIT:ENI');
assert.equal(C.fromFigi([{name:'Novo Nordisk',ticker:'NOVO B',exchCode:'DC',marketSector:'Equity',securityType:'Common Stock'}])[0].googleSymbol,'CPH:NOVO-B');
const source=await readFile(new URL('../dist/server/index.js',import.meta.url),'utf8');const Worker=(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))).default;
const req=b=>new Request('https://burtsa.example/api/market/catalog',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
const fixture={name:'ENI',ticker:'ENI',exchCode:'IM',marketSector:'Equity',securityType:'Common Stock'};
globalThis.fetch=async (u,o)=>{assert.equal(u,'https://api.openfigi.com/v3/search');assert.deepEqual(JSON.parse(o.body),{query:'Eni',marketSecDes:'Equity',exchCode:'IM'});return new Response(JSON.stringify({data:[fixture]}));};
let r=await Worker.fetch(req({query:'Eni',exchCode:'IM'}));assert.equal(r.status,200);assert.equal(C.fromFigi((await r.json()).data)[0].googleSymbol,'BIT:ENI');
globalThis.fetch=async (u,o)=>{assert.equal(u,'https://api.openfigi.com/v3/mapping');assert.deepEqual(JSON.parse(o.body),[{idType:'ID_ISIN',idValue:'IT0003132476',exchCode:'IM'}]);return new Response(JSON.stringify([{data:[fixture]}]));};
r=await Worker.fetch(req({query:'IT0003132476',exchCode:'IM'}));assert.equal(r.status,200);assert.equal(C.fromFigi((await r.json()).data,'IT0003132476')[0].isin,'IT0003132476');
globalThis.fetch=async (u,o)=>{assert.equal(u,'/api/market/catalog');assert.equal(JSON.parse(o.body).exchCode,'IM');return new Response(JSON.stringify({data:[fixture]}));};
assert.equal((await C.remote('Eni',{market:'BIT'}))[0].googleSymbol,'BIT:ENI');
console.log('European catalog, currencies, no fabricated prices, exchange filter and scoped ISIN mapping passed.');
