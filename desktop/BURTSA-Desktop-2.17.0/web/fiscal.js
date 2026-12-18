/* Gipuzkoa: official coefficients (DA primera, decrees cited below). Fiscal estimate, not tax return. */
(function(root){
'use strict';
const tables={
 2024:[1.945,2.066,1.989,1.945,1.902,1.850,1.787,1.721,1.660,1.614,1.567,1.517,1.467,1.426,1.370,1.366,1.344,1.303,1.274,1.254,1.252,1.252,1.252,1.228,1.208,1.197,1.197,1.161,1.074,1.036,1],
 2025:[1.969,2.091,2.014,1.969,1.925,1.873,1.809,1.742,1.680,1.634,1.586,1.536,1.485,1.444,1.387,1.383,1.360,1.319,1.290,1.270,1.268,1.268,1.267,1.243,1.223,1.212,1.212,1.175,1.088,1.050,1.018,1],
 2026:[2.030,2.156,2.076,2.030,1.985,1.931,1.866,1.796,1.732,1.685,1.635,1.583,1.531,1.489,1.430,1.426,1.402,1.360,1.330,1.309,1.307,1.307,1.307,1.281,1.261,1.249,1.249,1.212,1.121,1.082,1.050,1.020,1]
};
const sources={
 2024:{name:'Decreto Foral 58/2023, de 28 de diciembre, DA primera',url:'https://noticias.juridicas.com/base_datos/CCAA/824238-df-58-2023-de-28-dic-gipuzkoa-modificacion-del-reglamento-del-impuesto-sobre.html'},
 2025:{name:'Decreto Foral 61/2024, de 27 de diciembre, DA primera',url:'https://noticias.juridicas.com/base_datos/CCAA/942442-df-61-2024-de-27-de-dic-gipuzkoa-modificacion-del-reglamento-del-irpf-y.html'},
 2026:{name:'Decreto Foral 27/2025, de 23 de diciembre, DA primera (BOG 30/12/2025)',url:'https://noticias.juridicas.com/base_datos/CCAA/982949-df-27-2025-de-23-dic-gipuzkoa-desarrollan-reglamentariamente-diversas-modificaciones.html'}
};
function factor(year,acquired){const i=acquired==='1994-12-31'?1:Math.max(0,Number(acquired.slice(0,4))-1994);return tables[year]?.[i]??null;}
function dateShift(date,months){const d=new Date(date+'T00:00:00Z'),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);const end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,end));return d.toISOString().slice(0,10);}
function report(M,data,year){const saleList=M.annual(data,year).sales,source=sources[year]||null;
 const rows=saleList.map(s=>{const reviewType=['ETC','ETN'].includes(s.type);const lots=s.allocations.map(l=>{const coefficient=reviewType?null:factor(year,l.date);return {...l,coefficient,updated:coefficient===null?null:l.cost*coefficient};});const supported=lots.every(l=>l.updated!==null);
  const updatedRaw=supported?lots.reduce((a,l)=>a+l.updated,0):null;const updated=supported?M.cents(updatedRaw):null;const gain=supported?M.cents(s.net-updatedRaw):null;
  // Screen broadly (one year before/after); not a determination of a disallowed loss.
  const possible=(gain??s.gain)<0&&data.purchases.some(p=>(p.ticker===s.ticker||(s.isin&&p.isin===s.isin))&&p.date>=dateShift(s.date,-12)&&p.date<=dateShift(s.date,12)&&!s.allocations.some(l=>l.purchaseId===p.id&&(l.originalQtyConsumed??l.qty)>=p.qty-1e-8));
  return {...s,lots,updated,gainFiscal:gain,reviewType,possibleRebuy:possible,reviewLoss:(gain??s.gain)<0};
 });
 const applicable=!!source&&rows.every(r=>r.updated!==null),sum=f=>M.cents(rows.reduce((a,r)=>a+f(r),0));return {source,rows,applicable,gains:applicable?sum(r=>Math.max(0,r.gainFiscal)):null,losses:applicable?sum(r=>Math.min(0,r.gainFiscal)):null,net:applicable?sum(r=>r.gainFiscal):null};
}
const api={factor,report,sources};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BurtsaFiscal=api;
})(globalThis);
