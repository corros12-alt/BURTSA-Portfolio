import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const require=createRequire(import.meta.url), M=require('../web/model.js');globalThis.Burtsa=M;
const Market=globalThis.Market=require('../web/market.js'),C=globalThis.Catalog=require('../web/catalog.js'),G=require('../web/google.js'),F=require('../web/fiscal.js'),I=require('../web/import.js');
const all=C.search('','','commodity');
assert.equal(all.length,29); // + Amundi Physical Gold ETC en Xetra y París
assert.ok(all.every(x=>x.type!=='Acción'&&x.price===null));
for (const [q,symbol,isin] of [['oro','ETR:PPFB','IE00B4ND3602'],['plata','BIT:PHAG','JE00B1VS3333'],['petróleo','ETR:OD7F','GB00B15KXV33'],['gas natural','ETR:OD7L','JE00BN7KB334'],['café','ETR:OD7B','JE00BN7KB557'],['cacao','BIT:COCO','JE00B2QXZK10'],['trigo','EPA:WEATP','JE00BN7KB664'],['cobre','ETR:OD7C','GB00B15KXQ89'],['maíz','ETR:OD7D','JE00BN7KB441']]) {
 const x=C.search(q,'','commodity').find(x=>x.googleSymbol===symbol);
 assert.ok(x,q);assert.equal(x.isin,isin);assert.equal(x.currency,'EUR');
 assert.ok(C.search(isin).some(x=>x.googleSymbol===symbol));
}
assert.ok(C.search('','ETR','ETC').every(x=>x.marketId==='ETR'&&x.type==='ETC'));
assert.ok(C.search('ETF').every(x=>x.type==='ETF'));
// "ETC" is also the exact BME symbol of Energy Solar Tech, so that share
// legitimately appears alongside the commodity ETCs.
assert.ok(C.search('ETC').every(x=>x.type==='ETC'||x.googleSymbol==='BME:ETC'));
assert.equal(C.search('ETC')[0].googleSymbol,'BME:ETC');
assert.ok(!C.matchesType({type:'ETF',name:'Gold Miners ETF'},'commodity'));
assert.ok(!C.matchesType({type:'Acción',name:'Copper Company'},'commodity'));
assert.ok(C.matchesType({type:'ETF',name:'WisdomTree Broad Commodities UCITS ETF'},'commodity'));
const asset=C.bySymbol('ETR:PPFB');
const buy={id:'p1',ticker:asset.ticker,name:asset.name,type:asset.type,isin:asset.isin,date:'2025-01-01',qty:10,price:20,fee:0,broker:''};
const d=M.empty();d.purchases=[buy];d.sales=[{id:'s1',ticker:buy.ticker,date:'2026-01-01',qty:5,gross:150,fee:0,broker:''}];
d.marketLinks[buy.ticker]=M.validateMarketLink({...asset,...Market.inferred(buy)});d.googleLinks[buy.ticker]=asset.googleSymbol;
const n=M.normalize(JSON.parse(JSON.stringify(d)));assert.equal(M.annual(n,2026).realized,50);assert.equal(M.positions(n)[0].qty,5);assert.equal(G.link(buy,n),asset.googleSymbol);
assert.equal(F.report(M,n,2026).rows[0].reviewType,true);assert.equal(F.report(M,n,2026).net,null);
assert.equal(M.validateAlert({id:'watch1',ticker:buy.ticker,currency:'EUR',direction:'above',target:25,status:'armed',watch:{name:asset.name,type:asset.type,isin:asset.isin,marketName:asset.marketName,currency:'EUR'}}).watch.type,'ETC');
const rows=I.readCSV('Tipo operación;Fecha;Símbolo;Activo;Tipo activo;Títulos;Precio unitario EUR;Comisiones EUR\nCompra;2025-01-01;PPFB.DE;Physical Gold;ETC;1;20;0');
assert.equal(I.prepare(M,M.empty(),rows).next.purchases[0].type,'ETC');
const figi=C.fromFigi([{name:'Sample commodity',ticker:'EXAMPLE',marketSector:'Corp',exchCode:'GY',securityType:'Exchange Traded Commodity'},{name:'Sample note',ticker:'NOTE',marketSector:'Corp',exchCode:'GY',securityType:'Exchange Traded Note'},{name:'Raw Future',ticker:'OIL',marketSector:'Comdty',exchCode:'GY',securityType:'Future'}]);
assert.deepEqual(figi.map(x=>x.type),['ETC','ETN']);
const html=await readFile(new URL('../web/catalog-ui.js',import.meta.url),'utf8');assert.ok(html.includes('Filtrar por tipo de activo'));
console.log('Commodity catalogue, category and market filters, aliases, security validation, purchase/sale, alert, import, persistence and fiscal review passed.');
