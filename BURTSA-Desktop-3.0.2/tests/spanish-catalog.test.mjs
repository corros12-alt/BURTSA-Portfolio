import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
globalThis.Burtsa=require('../web/model.js');
const C=require('../web/catalog.js');

// Spanish catalogue reviewed against BME listings on 2026-12-21:
// mercado continuo (122 securities) and BME Growth (105 securities).
const continuo=['A3M','ACS','ACX','ADX','ADZ','AEDAS','AENA','AI','AIR','ALM','ALNT','AMP','AMS','ANA','ANE','APAM','ARM','ART','ATRY','AZK','BBVA','BKT','BKY','CABK','CAF','CASH','CBAV','CCEP','CEV','CIE','CIRSA','CLEO','CLNX','CMO','COL','COXG','DESA','DIA','DIGIS','DOM','EAT','EBRO','EDR','ELE','ENC','ENER','ENG','ENO','EZE','FAE','FCC','FDR','FER','GAM','GEST','GRE','GRF','GRF.P','GSJ','HBX','HOME','IAG','IBE','IBG','IDR','IMC','INDXA','ISE','ISUR','ITX','IZER','LDA','LGT','LIB','LOG','MAP','MCM','MDF','MEL','MFEA','MRL','MTB','MTS','MVC','NEA','NTGY','NTH','NXT','NYE','OHLA','OLE','ORY','PHM','PRM','PRS','PSG','PUIG','PVA','R4','RED','REN','REP','RIO','RJF','RLIA','ROVI','SAB','SAN','SCYR','SLR','SOL','SQRL','TEF','TLGO','TRE','TSK','TUB','UBS','UNI','VID','VIS','VOC'];
const growth=['480S','AIG','AKL','ALC','ALQ','AMEN','APG','ATSI','BST','BYTE','CITY','CLR','COM','COXE','DOMO','EBROM','EEP','EIDF','ELZ','END','ENRS','ETC','FACE','GGC','GGR','GIGA','GRI','HAN','HLZ','IFLEX','IKM','KOM','LAB','LLN','LLYC','MAKS','NAT','NBI','NZI','OPTS','PANG','PAR','PTCA','RBT','RDG','SAI','SAI.B','SCO','SEC','SNG','SPH','STNA','TQT','TRTK','UMB','VANA','VYT','YABA','YADR','YADV','YAI1','YARP','YATO','YAZR','YBAR','YCPS','YDOA','YEIS','YENT','YEPSA','YEUR','YFID','YGMP','YGO2','YGOP','YHCR','YHSP','YHTI','YIBI','YIPS','YIRG','YISC','YKTS','YLFG','YMAT','YMCS','YMIB','YMIL','YMRE','YNPC','YORE','YPSN','YQUO','YSIL','YSRR','YTAN','YTCH','YTEM','YTRI','YTRM','YTST','YVCP','YVIT','YVIV','YZBL'];
const expected=[...continuo,...growth];
assert.equal(continuo.length,122);
assert.equal(growth.length,105);
assert.equal(new Set(expected).size,expected.length,'expected Spanish symbols must not repeat');

// Every expected security is findable by its exact BME symbol within the
// Spanish market (unscoped, "ETC" is the commodity-ETC type filter).
for(const code of expected){
  const found=C.search(code,'BME').filter(x=>x.googleSymbol==='BME:'+code);
  assert.equal(found.length,1,`BME:${code} must appear exactly once in the catalogue`);
  assert.equal(found[0].ticker,code+'.MC');
  assert.ok(found[0].isin,`BME:${code} must carry an ISIN`);
}

// Representative securities that used to be missing are findable by
// name, symbol and ISIN (Reig Jofre was the reported case).
for(const [query,code] of [
  ['Reig Jofre','RJF'],['Laboratorios Reig Jofre','RJF'],['RJF','RJF'],['ES0165359029','RJF'],
  ['Faes Farma','FAE'],['ES0134950F36','FAE'],
  ['Viscofan','VIS'],['ES0184262212','VIS'],
  ['Indexa','INDXA'],['DIGI','DIGIS'],['Arteche','ART'],
  ['Gigas','GIGA'],['ByteTravel','BYTE'],['ES0105817003','BYTE'],
  ['Vitruvio','YVIT'],['ES0105139002','YVIT'],
  ['Ebro Foods','EBRO'],['Ebro EV Motors','EBROM'],['Grifols clase B','GRF.P'],
]){
  assert.ok(C.search(query).some(x=>x.googleSymbol==='BME:'+code),`search "${query}" must find BME:${code}`);
}

// Parse the BME block of the source to check duplicates and ISIN validity,
// including entries the search index might hide.
const source=await readFile(new URL('../web/catalog.js',import.meta.url),'utf8');
const block=source.match(/add\('BME',\[([\s\S]*?)\]\);\nadd\('NASDAQ'/);
assert.ok(block,'BME catalogue block not found');
const rows=[...block[1].matchAll(/\['([^']+)','((?:[^'\\]|\\.)*)','([A-Z0-9]{12})'/g)]
  .map(m=>({code:m[1],name:m[2],isin:m[3]}));
assert.equal(rows.length,expected.length,'BME block must hold every expected security');
assert.deepEqual(rows.map(r=>r.code).sort(),[...expected].sort());
assert.equal(new Set(rows.map(r=>r.code)).size,rows.length,'duplicated BME symbol');
assert.equal(new Set(rows.map(r=>r.isin)).size,rows.length,'duplicated ISIN in the Spanish catalogue');

function isinCheckDigitOK(isin){
  if(!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(isin))return false;
  const digits=[...isin].map(c=>/[A-Z]/.test(c)?String(c.charCodeAt(0)-55):c).join('');
  let sum=0;
  [...digits].reverse().forEach((ch,i)=>{
    let d=Number(ch);
    if(i%2===1){d*=2;if(d>9)d-=9;}
    sum+=d;
  });
  return sum%10===0;
}
for(const row of rows){
  assert.ok(isinCheckDigitOK(row.isin),`invalid ISIN check digit: ${row.code} ${row.isin}`);
}
const spanish=rows.filter(r=>r.isin.startsWith('ES'));
assert.ok(spanish.length>=200,'most Spanish listings carry an ES ISIN');
for(const row of spanish)assert.match(row.isin,/^ES[A-Z0-9]{9}[0-9]$/);

// Known corrections stay corrected.
assert.equal(C.search('ES0105046017').find(x=>x.googleSymbol==='BME:AENA')?.code,'AENA');
assert.equal(C.search('ES0105046009').some(x=>x.googleSymbol==='BME:AENA'),false,'old pre-split Aena ISIN must be gone');
assert.ok(C.search('NL0015001FS8').some(x=>x.googleSymbol==='BME:FER'),'Ferrovial must carry its ISIN');

console.log(`Spanish catalogue passed: ${continuo.length} continuo + ${growth.length} BME Growth securities, no duplicates, ISIN check digits valid.`);
