/* Read-only performance views built from the same FIFO ledger as annual reports. */
(function(root){
'use strict';
const sum=(rows,fn)=>rows.reduce((n,x)=>n+fn(x),0);
function through(M,d,day,exclusive=false){
 const included=x=>exclusive?x.date<day:x.date<=day;
 // A split may be effective before its fractional cash settlement; omit that
 // settlement until its actual date rather than introducing a future sale.
 const splits=(d.splits||[]).filter(included).map(s=>s.cashQty&&!included({date:s.cashDate})?{...s,cashQty:0,cashNet:0}:s);
 return M.fifo({purchases:d.purchases.filter(included),sales:d.sales.filter(included),splits});
}
function lotMap(lots){
 const out=new Map();for(const l of lots){const x=out.get(l.ticker)||{qty:0,cost:0};x.qty+=l.qty;x.cost+=l.remainingCost;out.set(l.ticker,x);}return out;
}
// Native-market comparison is a separate, unrealized amount. In particular,
 // do not add it to realized EUR sales, EUR dividends or the EUR total.
function nativeComparison(p){
 const l=p?.local;
 if(!l||l.currency==='EUR')return null;
 const matches=l.quoteCurrency===l.currency,q=p.nativeQuote||p.quote;
 const price=matches?l.price:null,gain=matches?l.gain:null,pct=matches?l.pct:null;
 return {currency:l.currency,avg:l.avg,cost:l.cost,price,value:matches?l.value:null,gain,pct,
  date:price!==null?q?.date??null:null,status:gain===null?'unknown':l.status,
  reason:!q?'noQuote':!matches?'differentCurrency':l.avg===null?'missingCost':null};
}
function returnSignal(r){
 if(r.total!==null)return {value:r.total,currency:'EUR',scope:'total'};
 if(r.native?.gain!==null&&r.native?.gain!==undefined)return {value:r.native.gain,currency:r.native.currency,scope:'latent'};
 return {value:null,currency:'EUR',scope:'unknown'};
}
function report(M,d,range=null){
 const today=M.dateToday(),all=!range,from=range?.from||'1900-01-01',to=range?.to||today;
 if(!M.validDate(from)||!M.validDate(to)||from>to)throw Error('Indica un intervalo de fechas válido.');
 const ledger=M.fifo(d),end=all||to===today?ledger:through(M,d,to),start=all?null:through(M,d,from,true);
 const ending=lotMap(end.openLots),opening=lotMap(start?.openLots||[]);
 const current=all?new Map(M.positions(d,ledger).map(p=>[p.ticker,p])):new Map();
 const grouped=new Map();
 function asset(x){
  let g=grouped.get(x.ticker);
  if(!g){g={ticker:x.ticker,name:x.name,isin:x.isin||'',type:x.type||'Acción',hasPurchases:false,purchases:[],sales:[],dividends:[],splits:[]};grouped.set(x.ticker,g);}
  if(!g.isin&&x.isin)g.isin=x.isin;return g;
 }
 // Meta includes all past buys, even if a position is now completely sold.
 const inRange=x=>x.date>=from&&x.date<=to;
 for(const p of d.purchases)if(p.date<=to){const g=asset(p);g.hasPurchases=true;if(inRange(p))g.purchases.push(p);}
 for(const s of ledger.sales)if(inRange(s))asset(s).sales.push(s);
 for(const x of d.dividends||[])if(inRange(x))asset(x).dividends.push(x);
 for(const s of ledger.splits)if(inRange(s))asset(s).splits.push(s);
 const rows=[];
 for(const g of grouped.values()){
  const begin=opening.get(g.ticker)||{qty:0,cost:0},end=ending.get(g.ticker)||{qty:0,cost:0};
  if(!g.purchases.length&&!g.sales.length&&!g.dividends.length&&!g.splits.length&&!begin.qty&&!end.qty)continue;
  const p=current.get(g.ticker),open=end.qty>0,invested=M.cents(sum(g.purchases,M.cost)),netSales=M.cents(sum(g.sales,s=>s.net));
  // Match annual report rounding: gains and net dividend amounts are rounded
  // per actual transaction. Purchase and sale commissions are already included.
  const realized=M.cents(sum(g.sales,s=>s.gain)),dividend=M.cents(sum(g.dividends,M.dividendNet));
  const latent=all?(open?(p?.gain??null):0):null;
  const known=M.cents(realized+dividend+(latent??0)),complete=!all||latent!==null,total=complete?known:null;
  const fees=M.cents(sum(g.purchases,x=>x.fee)+sum(g.sales,x=>x.fee)+sum(g.dividends,x=>x.fee));
  const pct=all&&complete&&invested>0?100*total/invested:null;
  rows.push({...g,beginQty:begin.qty,beginCost:M.cents(begin.cost),qty:end.qty,remainingCost:M.cents(end.cost),open,invested,netSales,realized,dividend,latent,known,total,complete,pct,fees,position:p??null,native:nativeComparison(p),
   state:!open?(g.hasPurchases||g.sales.length||begin.qty?'closed':'dividendOnly'):'open'});
 }
 rows.sort((a,b)=>a.name.localeCompare(b.name,'es')||a.ticker.localeCompare(b.ticker));
 return {all,from,to,rows};
}
function summary(M,rows,all){
 const realized=M.cents(sum(rows,r=>r.realized)),dividend=M.cents(sum(rows,r=>r.dividend)),latent=M.cents(sum(rows,r=>r.latent??0)),missing=all?rows.filter(r=>!r.complete).length:0,known=M.cents(sum(rows,r=>r.known)),invested=M.cents(sum(rows,r=>r.invested));
 return {realized,dividend,latent:all?latent:null,missing,known,total:missing?null:known,invested,pct:all&&!missing&&invested>0?100*known/invested:null};
}
function years(M,r){
 const map=new Map(),add=(day,k,v)=>{const year=day.slice(0,4),row=map.get(year)||{year,buys:0,sales:0,realized:0,dividend:0};row[k]+=v;map.set(year,row);};
 for(const p of r.purchases)add(p.date,'buys',M.cost(p));
 for(const s of r.sales){add(s.date,'sales',s.net);add(s.date,'realized',s.gain);}
 for(const d of r.dividends)add(d.date,'dividend',M.dividendNet(d));
 for(const s of r.splits)add(s.date,'buys',0);
 return [...map.values()].sort((a,b)=>a.year.localeCompare(b.year)).map(y=>({...y,result:M.cents(y.realized+y.dividend)}));
}
// Closed-position history, segmented into holding cycles per ticker: a cycle
// starts when titles go from zero to positive and closes when a sale brings
// them back to zero. Selling out and later rebuying therefore yields a closed
// historical cycle here while the new open cycle stays in Mi cartera, so its
// latent result is never duplicated. Partial sales inside a still-open cycle
// are not closed positions and stay in Rentabilidad/Operaciones. Amounts come
// from the same FIFO ledger as report(): realized gains already include
// purchase and sale commissions. A dividend belongs to the cycle that was
// open when it was paid, or to the last closed cycle if it arrives after the
// closing sale but before any rebuy (payment usually follows the ex-date).
function closedPositions(M,d){
 const ledger=M.fifo(d),rows=[];
 const tickers=[...new Set(d.purchases.map(p=>p.ticker))];
 for(const ticker of tickers){
  const purchases=d.purchases.filter(p=>p.ticker===ticker);
  const sales=ledger.sales.filter(s=>s.ticker===ticker);
  const splits=(d.splits||[]).filter(s=>s.ticker===ticker);
  const dividends=(d.dividends||[]).filter(x=>x.ticker===ticker).sort((a,b)=>a.date.localeCompare(b.date));
  // Same-day order mirrors the ledger: splits first (same-day purchases are
  // already in new shares), then purchases, then sales (fractional cash
  // settlements before ordinary sales, as in fifo()).
  const events=[
   ...splits.map(s=>({date:s.date,kind:0,split:s})),
   ...purchases.map(p=>({date:p.date,kind:1,purchase:p})),
   ...sales.map(s=>({date:s.date,kind:s.splitCash?2:3,sale:s}))
  ].sort((a,b)=>a.date.localeCompare(b.date)||a.kind-b.kind);
  const cycles=[];let cycle=null,qty=0;
  for(const e of events){
   if(e.kind===0){if(cycle)qty*=M.splitRatio(e.split);continue;}
   if(e.kind===1){
    if(!cycle){cycle={ticker,name:e.purchase.name,isin:e.purchase.isin||'',type:e.purchase.type||'Acción',firstBuy:e.purchase.date,lastSale:null,purchases:[],sales:[],dividends:[]};cycles.push(cycle);}
    if(!cycle.isin&&e.purchase.isin)cycle.isin=e.purchase.isin;
    cycle.purchases.push(e.purchase);qty+=e.purchase.qty;continue;
   }
   if(!cycle)continue; // cannot happen in a valid ledger; never invent a cycle
   cycle.sales.push(e.sale);qty-=e.sale.qty;
   if(qty<=1e-9){cycle.lastSale=e.sale.date;cycle=null;qty=0;}
  }
  for(const div of dividends){
   const owner=cycles.find((c,i)=>div.date>=c.firstBuy&&(i+1>=cycles.length||div.date<cycles[i+1].firstBuy));
   if(owner)owner.dividends.push(div);
  }
  cycles.forEach((c,i)=>{
   if(!c.lastSale||!c.sales.length)return; // still open: belongs to Mi cartera
   const invested=M.cents(sum(c.purchases,M.cost)),netSales=M.cents(sum(c.sales,s=>s.net));
   const realized=M.cents(sum(c.sales,s=>s.gain)),dividend=M.cents(sum(c.dividends,M.dividendNet));
   const total=M.cents(realized+dividend);
   rows.push({ticker:c.ticker,name:c.name,isin:c.isin,type:c.type,firstBuy:c.firstBuy,lastSale:c.lastSale,closeYear:c.lastSale.slice(0,4),
    purchaseCount:c.purchases.length,saleCount:c.sales.length,dividendCount:c.dividends.length,
    invested,netSales,realized,dividend,total,pct:invested>0?100*total/invested:null,
    fees:M.cents(sum(c.purchases,x=>x.fee)+sum(c.sales,x=>x.fee)+sum(c.dividends,x=>x.fee)),
    reopened:i<cycles.length-1,currentlyOpen:i<cycles.length-1&&!cycles[cycles.length-1].lastSale});
  });
 }
 rows.sort((a,b)=>b.lastSale.localeCompare(a.lastSale)||a.name.localeCompare(b.name,'es')||a.ticker.localeCompare(b.ticker));
 return rows;
}
const api={report,summary,years,nativeComparison,returnSignal,closedPositions};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BurtsaReturns=api;
})(globalThis);
