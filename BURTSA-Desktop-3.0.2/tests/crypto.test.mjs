import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
globalThis.Burtsa=require('../web/model.js');
globalThis.Market=require('../web/market.js');
const C=require('../web/catalog.js');
const M=globalThis.Burtsa;

// Criptomonedas principales añadidas 2026-12-25.
const google=['BTC','ETH','XRP','BNB','SOL','ADA','DOT','LTC','BCH','UNI','XLM'];
const eodhdOnly=['DOGE','TRX','LINK','AVAX','SHIB','TON','NEAR'];
for(const code of [...google,...eodhdOnly]){
 const rows=C.search(code,'','Cripto').filter(x=>x.ticker===code+'-USD.CC');
 assert.equal(rows.length,1,code);
 const x=rows[0];
 assert.equal(x.type,'Cripto');assert.equal(x.marketName,'Criptomonedas');
 if(google.includes(code)){assert.equal(x.googleSymbol,'CURRENCY:'+code+'EUR',code);assert.equal(x.currency,'EUR',code);}
 else{assert.equal(x.googleSymbol,'',code);assert.equal(x.currency,'USD',code);assert.equal(x.eodhd,true,code);}
}
assert.ok(C.search('bitcoin').some(x=>x.ticker==='BTC-USD.CC'));
assert.ok(C.search('ethereum').some(x=>x.ticker==='ETH-USD.CC'));
assert.ok(C.search('cripto','','Cripto').length>=18);
assert.ok(C.typeOptions().some(x=>x.value==='Cripto'));

// Compra fraccionaria: 0,001 BTC y precio pequeño tipo SHIB.
const data=M.normalize({version:1,purchases:[
 {id:'c1',ticker:'BTC-USD.CC',name:'Bitcoin',isin:'',type:'Cripto',broker:'',date:'2026-12-20',qty:0.001,price:90000,fee:0.5},
 {id:'c2',ticker:'SHIB-USD.CC',name:'Shiba Inu',isin:'',type:'Cripto',broker:'',date:'2026-12-20',qty:1000000,price:0.00001,fee:0}
],sales:[{id:'s1',ticker:'BTC-USD.CC',date:'2026-12-21',qty:0.0005,gross:50,fee:0,broker:''}],quotes:{},googleLinks:{'BTC-USD.CC':'CURRENCY:BTCEUR'}});
const pos=M.positions(data);
const btc=pos.find(p=>p.ticker==='BTC-USD.CC');
assert.ok(Math.abs(btc.qty-0.0005)<1e-12);
assert.equal(data.googleLinks['BTC-USD.CC'],'CURRENCY:BTCEUR');
console.log('crypto ok');

// La hoja puede devolver precio sin atributo currency en pares CURRENCY:
// la divisa se deduce del símbolo, sin tocar el Apps Script del usuario.
globalThis.Market=require('../web/market.js');
const G=require('../web/google.js');
const btcQuote=await G.convert({symbol:'CURRENCY:BTCEUR',price:46000,currency:'',tradeTime:null,delay:null},'2026-12-25T08:00:00.000Z');
assert.equal(btcQuote.price,46000);assert.equal(btcQuote.currency,'EUR');assert.equal(btcQuote.date,'2026-12-25');
await assert.rejects(()=>G.convert({symbol:'BME:BBVA',price:12,currency:'',tradeTime:null,delay:null},'2026-12-25T08:00:00.000Z'),/divisa/);
console.log('crypto google quote ok');
