/* BURTSA Portfolio – browser-local ledger. All amounts are EUR. */
(function(root){
'use strict';
const KEY='burtsa.portfolio.v1';
const empty=()=>({version:1,purchases:[],sales:[],splits:[],dividends:[],dividendEvents:[],alerts:[],history:[],quotes:{},nativeQuotes:{},fxRates:{},marketLinks:{},googleLinks:{}});
const dateToday=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const validDate=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'1900-01-01'||s>dateToday())return false; const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s};
const ticker=s=>String(s??'').trim().toUpperCase();
const validTicker=s=>/^[A-Z0-9][A-Z0-9.\-_^=]{0,23}$/.test(s);
const isNum=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const cost=p=>p.qty*p.price+p.fee;
const cents=v=>(Math.sign(v)*Math.round((Math.abs(v)+Number.EPSILON)*100)/100)||0;
// All accounting totals remain EUR. The optional fx record retains the
// operation's original amount (unit price for buys, gross total for sales).
const fxCurrency=v=>String(v||'').trim()==='GBp'?'GBX':String(v||'').trim().toUpperCase();
function validateOperationFx(fx,day,eur){
 if(fx==null)return null;
 const currency=fxCurrency(fx.currency),amount=fx.amount,rate=fx.rate,source=fx.source==='reference'?'reference':'manual',rateDate=fx.rateDate||day;
 if(!/^[A-Z]{3}$/.test(currency)||currency==='EUR'||!isNum(amount,0.000001,1e12)||!isNum(rate,0.000000000001,1e6)||!validDate(rateDate)||rateDate>day)throw Error('Revisa la divisa, el importe original y el tipo de cambio (EUR por 1 unidad de divisa).');
 const converted=amount*rate;if(!Number.isFinite(converted)||Math.abs(converted-eur)>Math.max(1e-8,Math.abs(eur)*1e-10))throw Error('El importe en EUR no coincide con la divisa y el cambio registrados.');
 return {currency,amount,rate,rateDate,source,...(source==='reference'?{provider:String(fx.provider||'Referencia diaria').slice(0,40)}:{})};
}
function operationAmount(amount,currency,rate,day,info={}){
 currency=fxCurrency(currency);if(!isNum(amount,0.000001,1e12))throw Error('Introduce un importe positivo.');
 if(currency==='EUR')return {eur:amount,fx:null};
 const eur=amount*rate,fx=validateOperationFx({currency,amount,rate,rateDate:info.rateDate||day,source:info.source,provider:info.provider},day,eur);
 return {eur,fx};
}
// The actual debit in EUR includes the commission, so the form only asks
// for shares and that total: the euro unit price is (total - fee) / qty,
// which keeps cost = qty * price + fee identical to the old entry form.
// The original foreign unit price is only derived when an exchange rate
// for the purchase date is actually known (the rate already stored on the
// purchase being edited, or the known rate for that exact date); it is
// then marked as calculated. Otherwise the purchase simply has no fx
// record, as legacy foreign purchases already may, and the euro result
// keeps working. No rate is ever invented.
const dayDistance=(a,b)=>Math.abs(Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000;
// A stored original price is only believable if its rate is compatible with
// a known rate from around the purchase date. The old form could derive an
// absurd rate (e.g. 4.875 EUR/USD from 40 USD against 195 EUR), which made
// an impossible euro/foreign price pair look mathematically coherent.
function fxRatePlausible(rate,known,day){
 if(!known||!isNum(known.rate,.000000000001,1e6)||!validDate(known.date)||dayDistance(known.date,day)>7)return true;
 return Math.abs(rate/known.rate-1)<=.1;
}
function purchaseAmountFromSettlement(qty,currency,total,fee,day,prior=null,known=null){
 currency=fxCurrency(currency);
 if(!isNum(qty,.000001,1e9)||!isNum(fee,0,1e9))throw Error('Indica un número de títulos positivo y una comisión no negativa.');
 if(!isNum(total,.000001,1e12)||total<=fee)throw Error('Introduce el importe total pagado en euros, incluidas las comisiones. Debe ser mayor que la comisión.');
 const eur=(total-fee)/qty;
 if(!isNum(eur,.000001,1e9))throw Error('Revisa el importe pagado, el número de títulos y la comisión.');
 if(currency==='EUR')return {eur,fx:null,total};
 if(!/^[A-Z]{3}$/.test(currency))throw Error('Revisa la divisa de la operación.');
 const priorFx=prior?.fx&&fxCurrency(prior.fx.currency)===currency&&isNum(prior.fx.rate,.000000000001,1e6)&&fxRatePlausible(prior.fx.rate,known,day)?prior.fx:null;
 // An unchanged historical purchase must retain its saved original price,
 // rate and source exactly as recorded, provided that record is coherent.
 if(priorFx&&prior.date===day&&prior.qty===qty&&prior.fee===fee&&Math.abs(cost(prior)-total)<=1e-8){
  return {eur:prior.price,fx:priorFx,total:cost(prior)};
 }
 // Anything changed (shares, total, fee, currency or date): the previous
 // original price no longer applies. Derive a new one only from a rate
 // known for the exact purchase date, marked as calculated; otherwise the
 // purchase simply has no original price. Never keep an incompatible pair.
 let rate=null;
 if(known&&known.date===day&&isNum(known.rate,.000000000001,1e6))rate=known.rate;
 else if(priorFx&&prior.date===day&&priorFx.rateDate===day)rate=priorFx.rate;
 if(rate===null)return {eur,fx:null,total};
 const fx=validateOperationFx({currency,amount:eur/rate,rate,rateDate:day,source:'reference',provider:'Calculado'},day,eur);
 return {eur,fx,total};
}
// Sequential attribution: price changes at acquisition FX, then changes in FX
// at the current local price. Fees are separate. No inferred legacy FX.
function currencyBreakdown(lots,localPrice,currency,rate,extraFee=0){
 currency=fxCurrency(currency);if(currency==='EUR'||!lots.length||!isNum(localPrice,0,1e12)||!isNum(rate,0.000000000001,1e6)||lots.some(l=>!l.fx||fxCurrency(l.fx.currency)!==currency))return null;
 let priceEffect=0,fxEffect=0,fees=extraFee;for(const l of lots){priceEffect+=l.qty*(localPrice-l.fx.amount)*l.fx.rate;fxEffect+=l.qty*localPrice*(rate-l.fx.rate);fees+=l.fee;}
 return {currency,priceEffect:cents(priceEffect),fxEffect:cents(fxEffect),fees:cents(-fees),net:cents(priceEffect+fxEffect-fees)};
}
function validatePurchase(p){
 if(!p||typeof p!=='object')throw Error('Compra no válida.');
 const clean={id:String(p.id??''),ticker:ticker(p.ticker),name:String(p.name??'').trim(),isin:String(p.isin??'').trim().toUpperCase(),type:p.type,broker:String(p.broker??'').trim(),date:p.date,qty:p.qty,price:p.price,fee:p.fee};
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(clean.id)||!validTicker(clean.ticker))throw Error('Indica un símbolo bursátil válido, por ejemplo BBVA.MC.');
 if(!clean.name||clean.name.length>100)throw Error('Indica el nombre del activo (máximo 100 caracteres).');
 if(clean.isin&&!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(clean.isin))throw Error('El ISIN debe tener 12 caracteres válidos.');
 if(!['Acción','ETF','ETC','ETN','Cripto'].includes(clean.type)||clean.broker.length>80||!validDate(clean.date))throw Error('Revisa el tipo, bróker y fecha de compra.');
 if(!isNum(clean.qty,0.000001,1e9)||!isNum(clean.price,0.000001,1e9)||!isNum(clean.fee,0,1e9)||cost(clean)>1e12)throw Error('Revisa los importes: títulos y precio deben ser positivos, y las comisiones no negativas.');
 const fx=validateOperationFx(p.fx,clean.date,clean.price);if(fx)clean.fx=fx;return clean;
}
// Edit an original acquisition, not an adjusted FIFO lot. Keep its identity and
// chronological position within the same day; validate the entire resulting ledger.
function replacePurchase(data,id,changes){
 const index=data.purchases.findIndex(p=>p.id===id);
 if(index<0)throw Error('La compra original ya no existe.');
 const merged={...data.purchases[index],...changes,id};
 // An explicit fx:null (the simplified form found no coherent original
 // price) must remove the stored one, not resurrect it through the merge.
 // Likewise, a price change without an fx record drops an original price
 // that no longer matches the euro price instead of keeping both.
 if('fx' in changes&&!changes.fx)delete merged.fx;
 else if(!('fx' in changes)&&merged.fx&&Math.abs(merged.fx.amount*merged.fx.rate-merged.price)>Math.max(1e-8,Math.abs(merged.price)*1e-10))delete merged.fx;
 const edited=validatePurchase(merged);
 const next={...data,purchases:data.purchases.map((p,i)=>i===index?edited:p)};
 return normalize(next);
}
// Delete one original acquisition. The whole resulting ledger is validated:
// if sales or splits would become incompatible, normalize/fifo throws and
// nothing is deleted. Sales, dividends and alerts are never touched.
function deletePurchase(data,id){
 const index=data.purchases.findIndex(p=>p.id===id);
 if(index<0)throw Error('La compra original ya no existe.');
 try{
  return normalize({...data,purchases:data.purchases.filter((p,i)=>i!==index)});
 }catch(e){
  throw Error('No se puede eliminar esta compra: '+e.message+' Elimina o corrige antes la venta o el split afectado.');
 }
}
// Delete a whole position: every purchase, sale, split, dividend (recorded
// and market-detected), alert, quote and market link of that ticker, and
// nothing of any other asset. The resulting ledger is validated with
// normalize/FIFO; if it does not validate, nothing is deleted. The
// aggregate valuation history and per-currency fx rates are kept.
function deletePosition(data,rawTicker){
 const t=ticker(rawTicker);
 if(!validTicker(t))throw Error('Símbolo no válido.');
 const keep=x=>x.ticker!==t;
 const purchases=(data.purchases||[]).filter(keep),sales=(data.sales||[]).filter(keep),splits=(data.splits||[]).filter(keep),dividends=(data.dividends||[]).filter(keep),dividendEvents=(data.dividendEvents||[]).filter(keep),alerts=(data.alerts||[]).filter(keep);
 const without=obj=>{const out={...(obj||{})};delete out[t];return out;};
 const quotes=without(data.quotes),nativeQuotes=without(data.nativeQuotes),marketLinks=without(data.marketLinks),googleLinks=without(data.googleLinks);
 const removed=(data.purchases||[]).length-purchases.length+(data.sales||[]).length-sales.length+(data.splits||[]).length-splits.length+(data.dividends||[]).length-dividends.length+(data.dividendEvents||[]).length-dividendEvents.length+(data.alerts||[]).length-alerts.length+((data.quotes||{})[t]?1:0)+((data.nativeQuotes||{})[t]?1:0);
 if(!removed)throw Error('La posición ya no existe.');
 try{
  return normalize({...data,purchases,sales,splits,dividends,dividendEvents,alerts,quotes,nativeQuotes,marketLinks,googleLinks});
 }catch(e){
  throw Error('No se puede borrar esta posición: '+e.message);
 }
}
function validateSale(s){
 if(!s||typeof s!=='object')throw Error('Venta no válida.');
 const clean={id:String(s.id??''),ticker:ticker(s.ticker),date:s.date,qty:s.qty,gross:s.gross,fee:s.fee,broker:String(s.broker??'').trim()};
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(clean.id)||!validTicker(clean.ticker)||!validDate(clean.date)||clean.broker.length>80)throw Error('Revisa el símbolo, fecha y bróker de la venta.');
 if(!isNum(clean.qty,0.000001,1e9)||!isNum(clean.gross,0.000001,1e12)||!isNum(clean.fee,0,1e9))throw Error('Introduce un número de títulos e importe total de venta positivos y comisiones no negativas.');
 const fx=validateOperationFx(s.fx,clean.date,clean.gross);if(fx)clean.fx=fx;return clean;
}
// Effective-date split: new shares / old shares. Purchases and ordinary
// sales on that day are treated as already denominated in the new shares.
function validateSplit(s){
 if(!s||typeof s!=='object')throw Error('Operación societaria no válida.');
 const x={id:String(s.id||''),ticker:ticker(s.ticker),date:s.date,newShares:s.newShares,oldShares:s.oldShares};
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(x.id)||!validTicker(x.ticker)||!validDate(x.date)||![x.newShares,x.oldShares].every(n=>Number.isSafeInteger(n)&&n>=1&&n<=1000000)||x.newShares===x.oldShares)throw Error('Indica la fecha efectiva y una proporción distinta de 1:1, con números enteros positivos.');
 const cashQty=s.cashQty??0,cashNet=s.cashNet??0,cashDate=s.cashDate||x.date;
 if(cashQty||cashNet){
  if(x.newShares>=x.oldShares||!isNum(cashQty,.000001,1e9)||!isNum(cashNet,.000001,1e12)||!validDate(cashDate)||cashDate<x.date)throw Error('Revisa los títulos fraccionarios liquidados, el importe neto en euros y la fecha.');
  x.cashQty=cashQty;x.cashNet=cashNet;x.cashDate=cashDate;
 }
 const aa=s.alertAdjustments??[];
 if(!Array.isArray(aa)||aa.length>2000)throw Error('Ajustes de alertas no válidos.');
 x.alertAdjustments=aa.map(a=>{if(!a||!/^[a-zA-Z0-9_-]{1,100}$/.test(a.id)||!isNum(a.before,.000001,1e9)||!isNum(a.after,.000001,1e9)||!/^[A-Z]{3}$/.test(a.currency))throw Error('Ajuste de alerta no válido.');return {id:a.id,before:a.before,after:a.after,currency:a.currency};});
 return x;
}
const splitRatio=s=>s.newShares/s.oldShares;
const splitCashId=s=>'split_cash:'+s.id;
const cashSales=d=>(d.splits||[]).filter(s=>s.cashQty>0).map(s=>({id:splitCashId(s),ticker:s.ticker,date:s.cashDate,qty:s.cashQty,gross:s.cashNet,fee:0,broker:'',splitCash:s.id}));
const saleEntries=d=>[...(d.sales||[]),...cashSales(d)];
const lastSplitDate=(d,t)=>(d.splits||[]).filter(s=>s.ticker===t).reduce((day,s)=>s.date>day?s.date:day,'');
function fifo(data){
 const pools=new Map(),lotsById=new Map(),results=[],splits=[];
 for(const p of data.purchases){const lot={original:p,qty:p.qty,cost:cost(p),fee:p.fee,factor:1};lotsById.set(p.id,lot);let g=pools.get(p.ticker);if(!g){g={lots:[],cursor:0,meta:p};pools.set(p.ticker,g);}g.lots.push(lot);if(!g.meta.isin&&p.isin)g.meta=p;}
 for(const g of pools.values())g.lots.sort((a,b)=>a.original.date.localeCompare(b.original.date));
 const ordered=[...(data.splits||[]).map(s=>({kind:0,row:s})),...cashSales(data).map(s=>({kind:1,row:s})),...(data.sales||[]).map(s=>({kind:2,row:s}))].sort((a,b)=>a.row.date.localeCompare(b.row.date)||a.kind-b.kind);
 const tolerance=(a,b)=>Math.max(1e-10,Number.EPSILON*4*Math.max(Math.abs(a),Math.abs(b),1));
 const adjustedFx=lot=>lot.original.fx?{...lot.original.fx,amount:lot.original.fx.amount/lot.factor}:null;
 for(const {kind,row:sale} of ordered){
  const g=pools.get(sale.ticker);
  if(kind===0){
   if(!g)throw Error('No hay compras de '+sale.ticker+' anteriores al split.');
   const factor=splitRatio(sale);let before=0,after=0,costBefore=0;
   for(let i=g.cursor;i<g.lots.length;i++){
    const l=g.lots[i];if(l.original.date>=sale.date)break;
    before+=l.qty;costBefore+=l.cost;l.qty*=factor;l.factor*=factor;
    if(!isNum(l.qty,1e-10,1e9)||!Number.isFinite(l.factor)||l.factor<=0)throw Error('La proporción deja un número de títulos fuera de los límites admitidos.');
    after+=l.qty;
   }
   if(before<=0)throw Error('No hay títulos de '+sale.ticker+' abiertos antes del '+sale.date+'.');
   if((sale.cashQty||0)>after+tolerance(after,sale.cashQty||0))throw Error('La fracción liquidada supera los títulos resultantes del contrasplit.');
   splits.push({...sale,name:g.meta.name,isin:g.meta.isin,type:g.meta.type,before,after,cost:costBefore});continue;
  }
  if(!g)throw Error('No hay compras de '+sale.ticker+' para la venta del '+sale.date+'.');
  let left=sale.qty, basis=0;const allocations=[];
  while(left>tolerance(left,0)){
   const lot=g.lots[g.cursor];
   if(!lot||lot.original.date>sale.date)throw Error('No hay suficientes títulos de '+sale.ticker+' disponibles en la fecha '+sale.date+'. Revisa la venta o las compras anteriores.');
   const take=Math.min(lot.qty,left),whole=lot.qty-take<=tolerance(lot.qty,take);
   const ratio=whole?1:take/lot.qty,partCost=lot.cost*ratio,partFee=lot.fee*ratio,fx=adjustedFx(lot);
   allocations.push({purchaseId:lot.original.id,date:lot.original.date,broker:lot.original.broker,qty:take,price:lot.original.price/lot.factor,fee:partFee,cost:partCost,...(fx?{fx}:{}),...(lot.factor!==1?{splitFactor:lot.factor,originalQtyConsumed:take/lot.factor}:{})});
   basis+=partCost;left-=take;
   if(whole){lot.qty=0;lot.cost=0;lot.fee=0;g.cursor++;}else{lot.qty-=take;lot.cost-=partCost;lot.fee-=partFee;}
   if(left<=tolerance(sale.qty,left))left=0;
  }
  const net=sale.gross-sale.fee,gain=cents(net-basis);
  results.push({...sale,name:g.meta.name,isin:g.meta.isin,type:g.meta.type,unit:sale.gross/sale.qty,net,cost:basis,gain,pct:basis?100*(net-basis)/basis:0,allocations,fxBreakdown:sale.fx?currencyBreakdown(allocations,sale.fx.amount/sale.qty,sale.fx.currency,sale.fx.rate,sale.fee):null});
 }
 const openLots=[];for(const p of data.purchases){const lot=lotsById.get(p.id),fx=adjustedFx(lot);if(lot.qty>0)openLots.push({...p,qty:lot.qty,price:p.price/lot.factor,fee:lot.fee,originalQty:p.qty,originalFee:p.fee,remainingCost:lot.cost,...(fx?{fx}:{}),...(lot.factor!==1?{splitFactor:lot.factor,originalPrice:p.price}:{})});}
 return {openLots,sales:results,splits};
}
function adjustSplitAlerts(d,s){
 const records=[];d.alerts=(d.alerts||[]).map(a=>{
  if(a.ticker!==s.ticker||a.status==='triggered')return a;
  const target=a.target/splitRatio(s);const next=validateAlert({...a,target});
  records.push({id:a.id,before:a.target,after:next.target,currency:a.currency});return next;
 });return records;
}
// A market dividend is evidence of a distribution, never evidence of a broker credit.
function dividendEventKey(ticker,exDate,paymentDate,currency){return [ticker,exDate,paymentDate,currency].join('|');}
function validateDividendEvent(d){
 if(!d||typeof d!=='object')throw Error('Dato de dividendo de mercado no válido.');
 const t=ticker(d.ticker),symbol=ticker(d.symbol),currency=fxCurrency(d.currency),exDate=d.exDate,paymentDate=d.paymentDate;
 if(!validTicker(t)||!validTicker(symbol)||!validDate(exDate)||!validDate(paymentDate)||exDate>paymentDate||!/^([A-Z]{3})$/.test(currency)||!isNum(d.perShare,0.000000001,1e9))throw Error('Dividendo de mercado incompleto.');
 const id=dividendEventKey(t,exDate,paymentDate,currency);if(d.id!==undefined&&d.id!==id)throw Error('Identificador de dividendo no válido.');
 let rate=null,rateDate=null,rateSource='';
 if(currency==='EUR'){rate=1;rateDate=paymentDate;rateSource='EUR';}
 else if(d.rate!==null&&d.rate!==undefined){if(!isNum(d.rate,1e-12,1e6)||!validDate(d.rateDate)||d.rateDate>paymentDate)throw Error('Cambio del dividendo no válido.');rate=d.rate;rateDate=d.rateDate;rateSource=['Frankfurter','BCE'].includes(d.rateSource)?d.rateSource:'Referencia';}
 return {id,ticker:t,symbol,exDate,paymentDate,currency,perShare:d.perShare,rate,rateDate,rateSource,ignored:d.ignored===true};
}
function availableQty(data,t,day,editId){
 if(!validDate(day))return 0;
 const priorIndex=editId?(data.sales||[]).findIndex(s=>s.id===editId):-1;
 const events=[...data.purchases.filter(p=>p.ticker===t&&p.date<=day).map(p=>({date:p.date,kind:1,qty:p.qty})),...(data.splits||[]).filter(s=>s.ticker===t&&s.date<=day).map(s=>({date:s.date,kind:0,factor:splitRatio(s)})),...cashSales(data).filter(s=>s.ticker===t&&s.date<=day).map(s=>({date:s.date,kind:2,qty:s.qty})),...(data.sales||[]).filter((s,i)=>s.ticker===t&&s.id!==editId&&(s.date<day||(s.date===day&&(priorIndex===-1||i<priorIndex)))).map(s=>({date:s.date,kind:3,qty:s.qty}))].sort((a,b)=>a.date.localeCompare(b.date)||a.kind-b.kind);
 let qty=0;for(const e of events)qty=e.kind===0?qty*e.factor:qty+(e.kind===1?e.qty:-e.qty);
 return Math.max(0,qty);
}
function dividendShares(data,t,exDate){
 const events=[...data.purchases.filter(p=>p.ticker===t&&p.date<exDate).map(p=>({date:p.date,kind:1,qty:p.qty})),...(data.splits||[]).filter(s=>s.ticker===t&&s.date<=exDate).map(s=>({date:s.date,kind:0,factor:splitRatio(s)})),...saleEntries(data).filter(s=>s.ticker===t&&s.date<exDate).map(s=>({date:s.date,kind:2,qty:s.qty}))].sort((a,b)=>a.date.localeCompare(b.date)||a.kind-b.kind);
 let qty=0;for(const e of events)qty=e.kind===0?qty*e.factor:qty+(e.kind===1?e.qty:-e.qty);
 return Math.max(0,Math.round(qty*1e8)/1e8);
}
function detectedDividends(data,year=null){
 const assets=new Map(data.purchases.map(p=>[p.ticker,p]));
 const confirmed=data.dividends||[];
 return (data.dividendEvents||[]).filter(e=>!e.ignored&&e.paymentDate<=dateToday()&&(year===null||e.paymentDate.slice(0,4)===String(year))).flatMap(e=>{
  const asset=assets.get(e.ticker),qty=dividendShares(data,e.ticker,e.exDate);
  // A legacy manual receipt on the same payment date may already represent this payment.
  if(!asset||!qty||confirmed.some(d=>d.eventId===e.id||(d.ticker===e.ticker&&d.date===e.paymentDate)))return [];
  const original=qty*e.perShare,gross=e.rate===null?null:cents(original*e.rate);
  return [{...e,name:asset.name,isin:asset.isin,type:asset.type,date:e.paymentDate,qty,original,gross:gross>0?gross:null}];
 }).sort((a,b)=>a.date.localeCompare(b.date));
}
function validateDividend(d){
 if(!d||typeof d!=='object')throw Error('Dividendo no válido.');
 const x={id:String(d.id??''),ticker:ticker(d.ticker),name:String(d.name??'').trim(),isin:String(d.isin??'').trim().toUpperCase(),type:d.type||'Acción',date:d.date,broker:String(d.broker??'').trim(),gross:d.gross,domestic:d.domestic??0,foreign:d.foreign??0,fee:d.fee??0};
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(x.id)||!validTicker(x.ticker)||!validDate(x.date)||!x.name||x.name.length>100||x.broker.length>80||!['Acción','ETF','ETC','ETN','Cripto'].includes(x.type)||(x.isin&&!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(x.isin)))throw Error('Revisa el activo, bróker y fecha de cobro del dividendo.');
 if(!isNum(x.gross,0.000001,1e12)||![x.domestic,x.foreign,x.fee].every(v=>isNum(v,0,1e12))||x.domestic+x.foreign+x.fee>x.gross+1e-8)throw Error('El bruto debe ser positivo y las retenciones y gastos no pueden superar el bruto.');
 if(d.eventId!=null&&d.eventId!==''){if(typeof d.eventId!=='string'||!/^([A-Z0-9._^=\-]{1,24})\|\d{4}-\d{2}-\d{2}\|\d{4}-\d{2}-\d{2}\|[A-Z]{3}$/.test(d.eventId)||!d.eventId.startsWith(x.ticker+'|'))throw Error('Origen del dividendo no válido.');x.eventId=d.eventId;}
 return x;
}
const dividendNet=d=>cents(d.gross-d.domestic-d.foreign-d.fee);
function dividendSummary(d,year=null){const rows=(d.dividends||[]).filter(x=>year===null||x.date.slice(0,4)===String(year)).sort((a,b)=>a.date.localeCompare(b.date));const sum=k=>cents(rows.reduce((a,x)=>a+x[k],0));return {rows,gross:sum('gross'),domestic:sum('domestic'),foreign:sum('foreign'),fee:sum('fee'),net:cents(rows.reduce((a,x)=>a+dividendNet(x),0))};}
// Price alerts are single-use, explicitly denominated in a currency. A
// converted EUR price is used only for EUR alerts, never as a foreign price.
function validateAlert(a){
 const id=String(a?.id||''),t=ticker(a?.ticker),currency=fxCurrency(a?.currency),direction=a?.direction,status=a?.status||'armed',target=a?.target;
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||!validTicker(t)||!(/^[A-Z]{3}$/.test(currency))||!['above','below'].includes(direction)||!['armed','paused','triggered'].includes(status)||!isNum(target,.000001,1e9))throw Error('Revisa el activo, la divisa y el precio objetivo de la alerta.');
 let hit=null;
 if(status==='triggered'){
  const h=a.hit;
  if(!h||!isNum(h.price,0,1e9)||!validDate(h.date)||typeof h.detectedAt!=='string'||!Number.isFinite(Date.parse(h.detectedAt)))throw Error('Aviso de precio no válido.');
  hit={price:h.price,date:h.date,detectedAt:new Date(h.detectedAt).toISOString()};
 }
 let watch=null;
 if(a.watch!=null){
  const w=a.watch,name=String(w.name||'').trim(),type=w.type,isin=String(w.isin||'').trim().toUpperCase(),marketName=String(w.marketName||'').trim(),nativeCurrency=fxCurrency(w.currency);
  if(!name||name.length>100||!['Acción','ETF','ETC','ETN','Cripto'].includes(type)||(isin&&!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin))||marketName.length>100||(nativeCurrency&&!/^[A-Z]{3}$/.test(nativeCurrency)))throw Error('Datos del valor en seguimiento no válidos.');
  watch={name,type,isin,marketName,currency:nativeCurrency};
 }
 return {id,ticker:t,currency,direction,target,status,hit,...(watch?{watch}:{})};
}
function alertQuote(d,t,currency){
 const native=d.nativeQuotes?.[t],q=native||d.quotes?.[t];if(!q)return null;
 currency=fxCurrency(currency);const original=fxCurrency(q.currency)||'EUR';
 let price=null;
 if(typeof q.marketPrice==='number'&&original===currency)price=q.marketPrice;
 else if(typeof q.marketPrice==='number'&&original==='GBP'&&currency==='GBX')price=q.marketPrice*100;
 else if(typeof q.marketPrice==='number'&&original==='GBX'&&currency==='GBP')price=q.marketPrice/100;
 else if(currency==='EUR'&&!native)price=q.price;
 if(!isNum(price,0,1e9))return null;
 return {price,date:q.date,fetchedAt:q.fetchedAt||'',tradeTime:q.tradeTime||'',source:q.source||'Manual'};
}
const alertMet=(a,q)=>!!q&&(a.direction==='above'?q.price>=a.target:q.price<=a.target);
function evaluateAlerts(next,prior,now=new Date().toISOString()){
 const triggered=[],oldById=new Map((prior?.alerts||[]).map(a=>[a.id,a]));
 if(!next.alerts?.some(a=>a.status==='armed'))return triggered;
 const open=new Set(fifo(next).openLots.map(l=>l.ticker));
 next.alerts=next.alerts.map(a=>{
  if(a.status!=='armed'||(!a.watch&&!open.has(a.ticker)))return a;
  const quote=alertQuote(next,a.ticker,a.currency),old=oldById.get(a.id),prev=alertQuote(prior||{},a.ticker,a.currency);
  // Only react to a new quote, or a new/edited target already met by today's
  // quote. Rearming an already reached condition waits for a new observation.
  const changed=!!quote&&JSON.stringify(quote)!==JSON.stringify(prev);
  const newRule=!old||!!old.watch!==!!a.watch||old.ticker!==a.ticker||old.currency!==a.currency||old.direction!==a.direction||old.target!==a.target;
  if(!alertMet(a,quote)||(!changed&&!(newRule&&quote.date===dateToday())))return a;
  const reached=validateAlert({...a,status:'triggered',hit:{price:quote.price,date:quote.date,detectedAt:now}});triggered.push(reached);return reached;
 });
 return triggered;
}
// Reconstruct accounting flows only, using the dates of recorded operations.
// Historical market prices are never interpolated or backfilled.
function historyEvolution(d){
 const flows=new Map(),add=(day,k,amount)=>{const f=flows.get(day)||{buys:0,sales:0,dividends:0};f[k]+=amount;flows.set(day,f);};
 for(const p of d.purchases||[])add(p.date,'buys',cost(p));
 for(const s of saleEntries(d))add(s.date,'sales',s.gross-s.fee);
 for(const s of d.splits||[])add(s.date,'buys',0);
 for(const x of d.dividends||[])add(x.date,'dividends',dividendNet(x));
 const observations=new Map((d.history||[]).map(h=>[h.date,h])),days=[...new Set([...flows.keys(),...observations.keys()])].sort();
 let buys=0,sales=0,dividends=0;
 return days.map(date=>{const f=flows.get(date);if(f){buys+=f.buys;sales+=f.sales;dividends+=f.dividends;}const h=observations.get(date),capital=cents(buys-sales),complete=!!h&&h.known===h.total;
  return {date,capital,buys:cents(buys),sales:cents(sales),dividends:cents(dividends),observation:!!h,invested:h?.invested??null,value:h?.value??null,complete,known:h?.known??null,total:h?.total??null,oldestQuote:h?.oldestQuote??null,result:complete?cents(h.value-capital+dividends):null};
 });
}
function validateHistory(h){if(!Array.isArray(h)||h.length>4000)throw Error('Histórico de cartera inválido.');const days=new Set();return h.map(x=>{if(!x||!validDate(x.date)||days.has(x.date)||!isNum(x.invested,0,1e14)||!isNum(x.value,0,2e22)||!Number.isInteger(x.known)||!Number.isInteger(x.total)||x.known<0||x.total<x.known||x.total>20000||(x.oldestQuote&&!validDate(x.oldestQuote)))throw Error('Valoración histórica inválida.');days.add(x.date);return {date:x.date,invested:x.invested,value:x.value,known:x.known,total:x.total,oldestQuote:x.oldestQuote||null};}).sort((a,b)=>a.date.localeCompare(b.date));}
function captureHistory(d,day=dateToday()){if(!validDate(day))throw Error('Fecha de valoración inválida.');if(!d.purchases.length&&!d.sales?.length)return d;const ps=positions(d),s=summary(ps),oldestQuote=ps.filter(p=>p.quote||p.nativeQuote).map(p=>(p.nativeQuote||p.quote).date).sort()[0]||null;const h={date:day,invested:cents(s.invested),value:cents(s.value),known:s.known,total:s.total,oldestQuote};d.history=[...(d.history||[]).filter(x=>x.date!==day),h].sort((a,b)=>a.date.localeCompare(b.date)).slice(-4000);return d;}

function validateQuote(q){if(!q||!isNum(q.price,0,1e9)||!validDate(q.date))throw Error('La cotización debe ser un precio no negativo y una fecha válida.');const clean={price:q.price,date:q.date};if(['EODHD','Google Finance'].includes(q.source)&&typeof q.fetchedAt==='string'&&Number.isFinite(Date.parse(q.fetchedAt))&&isNum(q.marketPrice,0,1e9)&&/^[A-Za-z]{3}$/.test(q.currency||'')&&isNum(q.fxRate,0.000000000001,1e9)&&validDate(q.fxDate)&&q.fxDate<=q.date){return {...clean,source:q.source,...(q.source==='Google Finance'?{tradeTime:typeof q.tradeTime==='string'&&Number.isFinite(Date.parse(q.tradeTime))?new Date(q.tradeTime).toISOString():null,delay:typeof q.delay==='number'&&Number.isFinite(q.delay)&&q.delay>=0&&q.delay<=1440?q.delay:null}:{}),fetchedAt:new Date(q.fetchedAt).toISOString(),marketPrice:q.marketPrice,currency:q.currency,fxRate:q.fxRate,fxDate:q.fxDate,...(q.fxSource==='manual'?{fxSource:'manual'}:q.fxSource==='BCE'||q.fxSource==='Frankfurter'?{fxSource:q.fxSource}:{})};}return clean;}
// A market quote without an exchange rate is deliberately not a euro valuation.
function validateNativeQuote(q){
 if(!q||!['Google Finance','EODHD','Manual'].includes(q.source)||!isNum(q.marketPrice,0,1e9)||!/^[A-Za-z]{3}$/.test(q.currency||'')||q.currency==='EUR'||!validDate(q.date)||typeof q.fetchedAt!=='string'||!Number.isFinite(Date.parse(q.fetchedAt)))throw Error('Cotización en moneda local no válida.');
 return {price:null,date:q.date,source:q.source,marketPrice:q.marketPrice,currency:q.currency,fetchedAt:new Date(q.fetchedAt).toISOString(),tradeTime:typeof q.tradeTime==='string'&&Number.isFinite(Date.parse(q.tradeTime))?new Date(q.tradeTime).toISOString():null,delay:isNum(q.delay,0,1440)?q.delay:null};
}
// Last known exchange rate per currency (EUR per unit), kept so a position
// quoted in a foreign currency can still be valued in euros when a fresh
// rate cannot be fetched. Derived from converted quotes when absent.
function validateFxRates(raw,quotes={}){
 const out=Object.create(null);
 const put=(currency,rate,date,source)=>{const c=fxCurrency(currency);if(c&&c!=='EUR'&&isNum(rate,0.000000000001,1e9)&&validDate(date)&&(!out[c]||date>=out[c].date))out[c]={rate,date,source:['BCE','Frankfurter','manual'].includes(source)?source:''};};
 if(raw!==undefined){if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Tipos de cambio guardados no válidos.');for(const [c,x] of Object.entries(raw)){if(!x||typeof x!=='object')throw Error('Tipos de cambio guardados no válidos.');put(c,x.rate,x.date,x.source);if(!out[fxCurrency(c)])throw Error('Tipos de cambio guardados no válidos.');}}
 for(const q of Object.values(quotes))if(q.currency&&q.fxRate)put(q.currency,q.fxRate,q.fxDate,q.fxSource);
 return out;
}
function recordQuote(d,t,q){
 if(!validTicker(t))throw Error('Símbolo no válido.');
 if(q.date<lastSplitDate(d,t))throw Error('La cotización es anterior al último split. Se requiere un precio posterior.');
 d.nativeQuotes??={};if(q.price===null){d.nativeQuotes[t]=validateNativeQuote(q);return;}const clean=validateQuote(q);d.quotes[t]=clean;delete d.nativeQuotes[t];if(clean.currency&&clean.currency!=='EUR'&&clean.fxRate){d.fxRates??={};const c=fxCurrency(clean.currency),prior=d.fxRates[c];if(!prior||clean.fxDate>=prior.date)d.fxRates[c]={rate:clean.fxRate,date:clean.fxDate,source:clean.fxSource||''};}
}
function clearQuote(d,t){delete d.quotes[t];if(d.nativeQuotes)delete d.nativeQuotes[t];}
function validateMarketLink(l){if(!l||!validTicker(l.ticker)||!validTicker(l.code)||!validTicker(l.exchange)||l.ticker!==`${l.code}.${l.exchange}`||!['Acción','ETF','ETC','ETN','Cripto'].includes(l.type))throw Error('Vínculo de mercado no válido.');return {ticker:l.ticker,code:l.code,exchange:l.exchange,type:l.type,isin:/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(l.isin||'')?l.isin:'',currency:String(l.currency||'').slice(0,8),name:String(l.name||'').slice(0,100)};}
function normalize(data){if(!data||data.version!==1||!Array.isArray(data.purchases)||!data.quotes||typeof data.quotes!=='object'||Array.isArray(data.quotes)||data.purchases.length>20000)throw Error('Archivo incompatible con BURTSA Portfolio V1.');const ids=new Set(),meta=new Map();let totalCost=0;const purchases=data.purchases.map(p=>{p=validatePurchase(p);if(ids.has(p.id))throw Error('Hay identificadores de compra duplicados.');ids.add(p.id);const other=meta.get(p.ticker);if(other&&(other.type!==p.type||(other.isin&&p.isin&&other.isin!==p.isin)))throw Error('Un mismo símbolo tiene datos de activo incompatibles.');meta.set(p.ticker,{type:p.type,isin:p.isin||other?.isin||''});totalCost+=cost(p);if(totalCost>1e14)throw Error('La cartera excede el límite de importes de V1.');return p;});const quotes=Object.create(null);for(const [k,q] of Object.entries(data.quotes)){if(!validTicker(k)||k!==ticker(k))throw Error('Símbolo de cotización no válido.');quotes[k]=validateQuote(q);}const nativeQuotes=Object.create(null);if(data.nativeQuotes!==undefined){if(!data.nativeQuotes||typeof data.nativeQuotes!=='object'||Array.isArray(data.nativeQuotes))throw Error('Cotizaciones en moneda local no válidas.');for(const [k,q] of Object.entries(data.nativeQuotes)){if(!validTicker(k))throw Error('Símbolo de cotización no válido.');nativeQuotes[k]=validateNativeQuote(q);}}const marketLinks=Object.create(null);if(data.marketLinks&&typeof data.marketLinks==='object'&&!Array.isArray(data.marketLinks)){for(const [k,l] of Object.entries(data.marketLinks)){if(!validTicker(k))throw Error('Símbolo vinculado no válido.');marketLinks[k]=validateMarketLink(l);}}const googleLinks=Object.create(null);if(data.googleLinks&&typeof data.googleLinks==='object'&&!Array.isArray(data.googleLinks)){for(const [k,v] of Object.entries(data.googleLinks)){if(!validTicker(k)||typeof v!=='string'||!/^[A-Z0-9._-]{1,16}:[A-Z0-9._-]{1,32}$/.test(v))throw Error('Símbolo de Google Finance no válido.');googleLinks[k]=v;}}const rawSales=data.sales??[];if(!Array.isArray(rawSales)||rawSales.length>20000)throw Error('Historial de ventas no válido.');let totalSales=0;const sales=rawSales.map(s=>{s=validateSale(s);if(ids.has(s.id))throw Error('Hay identificadores de operación duplicados.');ids.add(s.id);totalSales+=s.gross;if(totalSales>1e14)throw Error('El historial excede el límite de importes.');return s;});const rawSplits=data.splits??[];if(!Array.isArray(rawSplits)||rawSplits.length>2000)throw Error('Historial de splits no válido.');const splitDates=new Set(),splits=rawSplits.map(s=>{const x=validateSplit(s),key=x.ticker+'|'+x.date;if(ids.has(x.id)||splitDates.has(key))throw Error('Ya existe un split del mismo valor en esa fecha.');ids.add(x.id);splitDates.add(key);return x;});for(const s of splits)if(s.cashQty&&splits.some(x=>x.ticker===s.ticker&&x.date>s.date&&x.date<=s.cashDate))throw Error('Hay otro split antes de la liquidación de fracciones. Registra la liquidación por separado en la fecha y unidades correctas.');const rawDividends=data.dividends??[];if(!Array.isArray(rawDividends)||rawDividends.length>20000)throw Error('Historial de dividendos no válido.');const dividends=rawDividends.map(d=>{const x=validateDividend(d);if(ids.has(x.id))throw Error('Hay identificadores de operación duplicados.');ids.add(x.id);return x;});const rawEvents=data.dividendEvents??[];if(!Array.isArray(rawEvents)||rawEvents.length>20000)throw Error('Historial automático de dividendos no válido.');const seenEvents=new Set();const dividendEvents=rawEvents.map(e=>{const x=validateDividendEvent(e);if(seenEvents.has(x.id))throw Error('Dividendo de mercado duplicado.');seenEvents.add(x.id);return x;});const history=validateHistory(data.history??[]);const rawAlerts=data.alerts??[];if(!Array.isArray(rawAlerts)||rawAlerts.length>2000)throw Error('Lista de alertas no válida.');const alertIds=new Set(),alerts=rawAlerts.map(a=>{const x=validateAlert(a);if(alertIds.has(x.id))throw Error('Hay alertas duplicadas.');alertIds.add(x.id);return x;});const fxRates=validateFxRates(data.fxRates,quotes);for(const p of purchases)if(p.fx&&!fxRatePlausible(p.fx.rate,fxRates[fxCurrency(p.fx.currency)],p.date))delete p.fx;for(const s of sales)if(s.fx&&!fxRatePlausible(s.fx.rate,fxRates[fxCurrency(s.fx.currency)],s.date))delete s.fx;const result={version:1,purchases,sales,splits,dividends,dividendEvents,alerts,history,quotes,nativeQuotes,fxRates,marketLinks,googleLinks};for(const t of new Set(splits.map(s=>s.ticker))){const day=lastSplitDate(result,t);if(quotes[t]?.date<day)delete quotes[t];if(nativeQuotes[t]?.date<day)delete nativeQuotes[t];}fifo(result);return result;}
// A market comparison is independent of today's foreign exchange rate. All
// ledger, FIFO and summary numbers remain EUR; local figures are derived only.
const denominationFactor=(from,to)=>from===to?1:from==='GBP'&&to==='GBX'?100:from==='GBX'&&to==='GBP'?.01:null;
function localPosition(g,quote){
 const nativeMarket=quote&&typeof quote.marketPrice==='number'&&/^[A-Z]{3}$/.test(fxCurrency(quote.currency));
 const quoteCurrency=quote?(nativeMarket?fxCurrency(quote.currency):'EUR'):'';
 const price=quote?(nativeMarket?quote.marketPrice:quote.price):null;
 const first=fxCurrency(g.lots[0]?.fx?.currency)||'EUR';
 const homogeneous=first!=='EUR'&&g.lots.every(l=>l.fx&&denominationFactor(fxCurrency(l.fx.currency),first)!==null);
 // If the quote is just a manually-entered euro price, preserve the original
 // purchase denomination where known but never compare unlike currencies.
 const currency=nativeMarket?quoteCurrency:homogeneous?first:'EUR';
 let cost=currency==='EUR'?g.cost:0;
 if(currency!=='EUR'){
  for(const l of g.lots){
   const f=l.fx&&denominationFactor(fxCurrency(l.fx.currency),currency);
   if(!l.fx||f===null||f===false||!Number.isFinite(l.fx.rate)||l.fx.rate<=0){cost=null;break;}
   cost+=(l.qty*l.fx.amount+l.fee/l.fx.rate)*f;
  }
 }
 const avg=cost!==null?cost/g.qty:null,value=price!==null?price*g.qty:null;
 const raw=cost!==null&&cost>0&&value!==null&&currency===quoteCurrency?value-cost:null;
 const gain=raw===null?null:cents(raw);
 return {currency,quoteCurrency,price,cost,avg,value,gain,pct:raw===null?null:100*raw/cost,status:gain===null?'unknown':gain>0?'positive':gain<0?'negative':'neutral'};
}
function saleGrossFromEntry(amount,fee,netInEuro){
 if(!isNum(amount,.000001,1e12)||!isNum(fee,0,1e9))throw Error('Indica un importe recibido positivo y comisiones no negativas.');
 return netInEuro?amount+fee:amount;
}
function positions(data,ledger=fifo(data)){const groups=new Map();for(const p of ledger.openLots){let g=groups.get(p.ticker);if(!g){g={ticker:p.ticker,name:p.name,isin:p.isin,type:p.type,qty:0,cost:0,fee:0,buys:0,lots:[]};groups.set(p.ticker,g);}g.qty+=p.qty;g.cost+=p.remainingCost;g.fee+=p.fee;g.buys++;g.lots.push(p);if(!g.isin)g.isin=p.isin;}
 return Array.from(groups.values()).map(g=>{const prior=Object.hasOwn(data.quotes,g.ticker)?data.quotes[g.ticker]:null,native=data.nativeQuotes&&Object.hasOwn(data.nativeQuotes,g.ticker)?data.nativeQuotes[g.ticker]:null,q=native?null:prior;
 // Euro valuation: converted quote when available; otherwise the foreign
 // price converted with the last known exchange rate for that currency, so
 // the euro result (including the currency effect) is shown even when the
 // original purchase price in that currency is unknown.
 let eurPrice=q?q.price:null,eurFx=q&&q.currency&&q.currency!=='EUR'&&q.fxRate?{rate:q.fxRate,date:q.fxDate,source:q.fxSource||'',currency:fxCurrency(q.currency),lastKnown:false}:null;
 if(eurPrice===null&&native){const known=data.fxRates?.[fxCurrency(native.currency)];if(known){eurPrice=native.marketPrice*known.rate;eurFx={rate:known.rate,date:known.date,source:known.source||'',currency:fxCurrency(native.currency),lastKnown:true};}}
 const value=eurPrice===null?null:g.qty*eurPrice;const rawGain=value===null?null:value-g.cost;const gain=rawGain===null?null:cents(rawGain);const pct=rawGain===null?null:100*rawGain/g.cost;return {...g,local:localPosition(g,native||q),avg:g.cost/g.qty,quote:q,nativeQuote:native,lastEuroQuote:native?prior:null,eurPrice,eurFx,fxBreakdown:q&&q.currency&&q.fxRate&&Math.abs(q.marketPrice*q.fxRate-q.price)<Math.max(1e-8,q.price*1e-10)?currencyBreakdown(g.lots,q.marketPrice,q.currency,q.fxRate):null,value,gain,pct,status:gain===null?'unknown':gain>0?'positive':gain<0?'negative':'neutral'};});}
function trackedAssets(d){
 const assets=new Map(positions(d).map(p=>[p.ticker,p]));
 for(const a of d.alerts||[]){
  if(!a.watch||assets.has(a.ticker))continue;
  const native=d.nativeQuotes?.[a.ticker]||null,prior=d.quotes?.[a.ticker]||null;
  assets.set(a.ticker,{ticker:a.ticker,...a.watch,watchOnly:true,quote:native?null:prior,nativeQuote:native,lastEuroQuote:native?prior:null,avg:null,pct:null,status:'unknown'});
 }
 return [...assets.values()];
}
function summary(ps){const invested=ps.reduce((a,p)=>a+p.cost,0);const priced=ps.filter(p=>p.value!==null&&p.value!==undefined);const pricedCost=priced.reduce((a,p)=>a+p.cost,0);const value=priced.reduce((a,p)=>a+p.value,0);const gain=cents(value-pricedCost);return {invested,pricedCost,value,gain,pct:pricedCost?100*(value-pricedCost)/pricedCost:0,known:priced.length,total:ps.length,missing:ps.length-priced.length,up:ps.filter(p=>p.status==='positive').length,down:ps.filter(p=>p.status==='negative').length,flat:ps.filter(p=>p.status==='neutral').length};}
function newID(){return globalThis.crypto?.randomUUID?.()??'b_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2)}
function demo(){const date=dateToday(), y=date.slice(0,4);const items=[['BBVA.MC','BBVA','ES0113211835','Acción',120,9.50,1.50,11.50,'01-09'],['ITX.MC','Inditex','ES0148396007','Acción',40,45,2,51,'02-12'],['TEF.MC','Telefónica','ES0178430E18','Acción',300,4,2,3.70,'03-15'],['IBE.MC','Iberdrola','ES0144580Y14','Acción',100,12,0,12,'04-20'],['VWCE.DE','Vanguard FTSE All-World','IE00BK5BQT80','ETF',20,130,3,140,'05-11'],['REP.MC','Repsol','ES0173516115','Acción',100,15,2,14.20,'06-22'],['BBVA.MC','BBVA','ES0113211835','Acción',80,10.75,1,11.50,'03-10']];const d=empty();items.forEach((v,i)=>{const [ticker,name,isin,type,qty,price,fee,q,md]=v;d.purchases.push({id:'demo_'+i,ticker,name,isin,type,qty,price,fee,broker:'Bróker Demo',date:[`${y}-${md}`,date].sort()[0]});d.quotes[ticker]={price:q,date};});const exDate=`${y}-03-20`,paymentDate=`${y}-04-03`;if(validDate(paymentDate))d.dividendEvents.push(validateDividendEvent({ticker:'BBVA.MC',symbol:'BBVA.MC',exDate,paymentDate,currency:'EUR',perShare:.25}));return d;}
function annual(data,year){const purchases=data.purchases.filter(p=>p.date.slice(0,4)===String(year)).sort((a,b)=>a.date.localeCompare(b.date));const ledger=fifo(data),sales=ledger.sales.filter(s=>s.date.slice(0,4)===String(year));const splits=ledger.splits.filter(s=>s.date.slice(0,4)===String(year));return {purchases,splits,count:purchases.length,invested:purchases.reduce((a,p)=>a+cost(p),0),fees:purchases.reduce((a,p)=>a+p.fee,0),sales,saleCount:sales.length,gross:sales.reduce((a,s)=>a+s.gross,0),saleFees:sales.reduce((a,s)=>a+s.fee,0),net:sales.reduce((a,s)=>a+s.net,0),basis:sales.reduce((a,s)=>a+s.cost,0),gains:cents(sales.reduce((a,s)=>a+Math.max(0,s.gain),0)),losses:cents(sales.reduce((a,s)=>a+Math.min(0,s.gain),0)),realized:cents(sales.reduce((a,s)=>a+s.gain,0))};}
const api={KEY,empty,dateToday,validDate,ticker,validTicker,fxCurrency,operationAmount,purchaseAmountFromSettlement,validateOperationFx,currencyBreakdown,validatePurchase,replacePurchase,deletePurchase,deletePosition,validateSale,validateSplit,splitRatio,splitCashId,saleEntries,lastSplitDate,adjustSplitAlerts,fifo,validateDividend,validateDividendEvent,dividendEventKey,availableQty,dividendShares,detectedDividends,dividendNet,dividendSummary,captureHistory,historyEvolution,validateAlert,alertQuote,alertMet,evaluateAlerts,validateQuote,validateNativeQuote,validateFxRates,recordQuote,clearQuote,validateMarketLink,normalize,positions,trackedAssets,localPosition,saleGrossFromEntry,summary,newID,demo,annual,cost,cents};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Burtsa=api;
})(globalThis);
