import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
globalThis.Burtsa=require('../web/model.js');
globalThis.Market=require('../web/market.js');
const C=require('../web/catalog.js');

// Lyxor (now Amundi) and iShares UCITS ETFs added 2026-12-24: ISIN -> EUR venues.
const expected={
 // Lyxor/Amundi
 FR0007054358:['ETR:LYSX','EPA:MSE'],
 LU1681047236:['ETR:V50A','EPA:C50'],
 IE000BI8OT95:['ETR:MWRE','EPA:MWRD'],
 LU1135865084:['ETR:LYP5'],
 LU1829221024:['ETR:LYMS','EPA:UST'],
 FR0010251744:['BME:LYXIB'],
 FR0010655746:['BME:AMIBX'],
 FR0010261198:['ETR:LYY5','EPA:MEU'],
 FR0010429068:['ETR:LYM7','EPA:LEM'],
 LU2182388236:['ETR:PR10','EPA:EGRI'],
 FR0013416716:['ETR:GLDA','EPA:GOLD'],
 // iShares
 IE00B53L3W79:['ETR:SXRT','AMS:CSX5'],
 IE00B53SZB19:['ETR:SXRV','AMS:CNDX'],
 IE00B4K48X80:['ETR:EUNK','AMS:IMAE'],
 IE00B53QG562:['ETR:SXR7','AMS:CEMU'],
 IE00B3F81R35:['ETR:EUN5','AMS:IEAC'],
 IE00BF11F565:['ETR:IUSG'],
 IE00B4WXJJ64:['ETR:EUNH','AMS:IEGA'],
 IE0008U15456:['ETR:O630'],
 IE00B3WJKG14:['ETR:QDVE'],
 IE00BYYHSQ67:['ETR:QDVW']
};
for(const [isin,symbols] of Object.entries(expected)){
 const found=C.search(isin);
 assert.deepEqual(found.map(x=>x.googleSymbol).sort(),[...symbols].sort(),isin);
 assert.ok(found.every(x=>x.isin===isin&&x.currency==='EUR'&&['ETF','ETC'].includes(x.type)),isin);
}
// Each added Google symbol resolves to exactly one listing.
for(const symbols of Object.values(expected))for(const s of symbols)
 assert.equal(C.search(s).filter(x=>x.googleSymbol===s).length,1,s);
// Brand and index searches find both families.
const lyxor=C.search('Lyxor').map(x=>x.googleSymbol);
for(const s of ['ETR:LYSX','EPA:MSE','ETR:V50A','BME:LYXIB','ETR:LYP5','ETR:LYMS'])assert.ok(lyxor.includes(s),s);
const euroStoxx=C.search('Euro Stoxx').map(x=>x.googleSymbol);
for(const s of ['ETR:LYSX','ETR:V50A','ETR:SXRT','AMS:CSX5'])assert.ok(euroStoxx.includes(s),s);
const ishares=C.search('iShares').map(x=>x.googleSymbol);
for(const s of ['ETR:SXRT','ETR:SXRV','ETR:EUNK','ETR:SXR7','ETR:EUN5','ETR:EUNH','ETR:QDVE','ETR:QDVW','ETR:EUNL','ETR:SXR8'])assert.ok(ishares.includes(s),s);
assert.ok(C.search('Nasdaq 100').some(x=>x.googleSymbol==='ETR:SXRV'));
assert.ok(C.search('Nasdaq 100').some(x=>x.googleSymbol==='ETR:LYMS'));
assert.ok(C.search('IBEX 35').some(x=>x.googleSymbol==='BME:AMIBX'));
assert.ok(C.search('dividendos').some(x=>x.googleSymbol==='ETR:QDVW'));
assert.ok(C.search('bonos corporativos').some(x=>x.googleSymbol==='ETR:IUSG'));
console.log('Lyxor/Amundi e iShares: búsqueda por ISIN, marca e índice sin duplicados.');
