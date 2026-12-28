import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
globalThis.Burtsa=require('../web/model.js');
globalThis.Market=require('../web/market.js');
const C=require('../web/catalog.js');

// Vanguard UCITS ETFs added 2026-12-24: ISIN -> EUR venues.
const expected={
 IE00BFMXXD54:['ETR:VUAA','BIT:VUAA'],
 IE00B3XXRP09:['ETR:VUSA','AMS:VUSA'],
 IE00BK5BQX27:['ETR:VWCG','AMS:VWCG'],
 IE00B945VV12:['ETR:VGEU','AMS:VEUR'],
 IE00BK5BR733:['ETR:VFEA'],
 IE00B3VVMM84:['ETR:VFEM','AMS:VFEM'],
 IE00BK5BQV03:['ETR:VGVF'],
 IE00BKX55T58:['ETR:VGVE','EPA:VEVE'],
 IE00BFMXYX26:['ETR:VJPA','BIT:VJPA'],
 IE00B95PGT31:['ETR:VJPN','AMS:VJPN'],
 IE00BG47KH54:['ETR:VAGF','BIT:VAGF'],
 IE00BG47KB92:['ETR:VAGE'],
 IE00BH04GL39:['ETR:VGEA'],
 IE00BZ163H91:['ETR:VGEB','EPA:VETY'],
 IE00BGYWT403:['ETR:VECA'],
 IE00BZ163G84:['ETR:VECP'],
 IE00BMVB5K07:['ETR:V20A'],
 IE00BMVB5L14:['ETR:V20D'],
 IE00BMVB5M21:['ETR:V40A'],
 IE00BMVB5N38:['ETR:V40D'],
 IE00BMVB5P51:['ETR:V60A'],
 IE00BMVB5Q68:['ETR:V60D'],
 IE00BMVB5R75:['ETR:V80A'],
 IE00BMVB5S82:['ETR:V80D']
};
for(const [isin,symbols] of Object.entries(expected)){
 const found=C.search(isin);
 assert.deepEqual(found.map(x=>x.googleSymbol).sort(),[...symbols].sort(),isin);
 assert.ok(found.every(x=>x.isin===isin&&x.currency==='EUR'&&x.type==='ETF'),isin);
}
// Each added Google symbol resolves to exactly one listing.
for(const symbols of Object.values(expected))for(const s of symbols)
 assert.equal(C.search(s).filter(x=>x.googleSymbol===s).length,1,s);
// Brand, index and Spanish searches find the family, old entries included.
const vanguard=C.search('Vanguard').map(x=>x.googleSymbol);
for(const s of ['ETR:VUAA','ETR:VUSA','ETR:VWCG','ETR:VFEA','ETR:VGVF','ETR:VJPA','ETR:VAGF','ETR:VGEA','ETR:VECA','ETR:V60A','ETR:VWCE'])assert.ok(vanguard.includes(s),s);
assert.ok(C.search('LifeStrategy').some(x=>x.googleSymbol==='ETR:V80A'));
assert.ok(C.search('LifeStrategy 60').some(x=>x.googleSymbol==='ETR:V60D'));
assert.ok(C.search('emergentes').some(x=>x.googleSymbol==='ETR:VFEA'));
assert.ok(C.search('Japon').some(x=>x.googleSymbol==='ETR:VJPA'));
assert.ok(C.search('bonos corporativos').some(x=>x.googleSymbol==='ETR:VECP'));
assert.ok(C.search('bonos gubernamentales').some(x=>x.googleSymbol==='ETR:VGEB'));
console.log('Vanguard UCITS: búsqueda por ISIN, marca e índice sin duplicados.');
