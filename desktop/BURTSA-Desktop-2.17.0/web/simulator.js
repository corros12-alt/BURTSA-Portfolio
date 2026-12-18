/* Hypothetical sales: reuse FIFO without changing ledger or quotes. */
(function(root){
'use strict';
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
function quote(M,p){
 const q=p.nativeQuote||p.quote;
 if(!q){const currency=M.fxCurrency(p.local?.currency)||'EUR';return {currency,price:null,rate:currency==='EUR'?1:null,quote:null};}
 if(typeof q.marketPrice==='number'&&/^[A-Z]{3}$/.test(M.fxCurrency(q.currency))){
  const currency=M.fxCurrency(q.currency),rate=currency==='EUR'?1:!p.nativeQuote&&finite(q.fxRate,1e-12,1e9)&&Math.abs(q.marketPrice*q.fxRate-q.price)<Math.max(1e-8,Math.abs(q.price)*1e-10)?q.fxRate:null;
  return {currency,price:q.marketPrice,rate,quote:q};
 }
 return {currency:'EUR',price:q.price,rate:1,quote:q};
}
function calculate(M,d,ticker,x){
 const qty=x.qty,price=x.price,fee=x.fee,currency=M.fxCurrency(x.currency),rate=currency==='EUR'?1:x.rate;
 if(!finite(qty,.000001,1e9))throw Error('Indica un número de títulos positivo (mínimo 0,000001).');
 if(!finite(price,0,1e9))throw Error('Introduce un precio de simulación no negativo.');
 if(!finite(fee,0,1e9))throw Error('Introduce una comisión de venta no negativa.');
 if(!/^[A-Z]{3}$/.test(currency))throw Error('Divisa no válida.');
 if(rate!==null&&!finite(rate,1e-12,1e9))throw Error('Indica un cambio a euros positivo.');
 const grossLocal=qty*price,gross=rate===null?null:grossLocal*rate;
 if(!finite(grossLocal,0,1e18)||gross!==null&&!finite(gross,0,1e12))throw Error('El importe de la simulación supera el límite admitido.');
 // FIFO only needs a quantity and a date to compute acquisition cost.
 // A placeholder gross is used internally ONLY when there is no euro
 // conversion or price is zero; it is never reported or stored.
 let id='simulation_preview';while((d.sales||[]).some(s=>s.id===id)||(d.purchases||[]).some(p=>p.id===id)||(d.splits||[]).some(s=>s.id===id))id+='_';
 const sale=M.validateSale({id,ticker,date:M.dateToday(),qty,gross:gross>=.000001?gross:1,fee,broker:''});
 const ledger=M.fifo({...d,sales:[...(d.sales||[]),sale]}),s=ledger.sales.find(s=>s.id===id);
 const remaining=ledger.openLots.filter(p=>p.ticker===ticker).reduce((n,p)=>n+p.qty,0);
 const net=gross===null?null:gross-fee,gain=net===null?null:M.cents(net-s.cost);
 return {qty,price,currency,rate,fee,grossLocal,gross,net,cost:s.cost,gain,pct:net===null||!s.cost?null:100*(net-s.cost)/s.cost,remaining,allocations:s.allocations,breakEven:rate===null?null:(s.cost+fee)/qty/rate};
}
const api={quote,calculate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BurtsaSimulator=api;
})(globalThis);
