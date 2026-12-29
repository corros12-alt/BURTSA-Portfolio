/* Read-only by-company performance. No changes to the saved portfolio. */
let returnsRange='all',returnsFrom='',returnsTo='',returnsSearch='',returnsStatus='all',returnsSort='total',returnsSelected=null,returnsReport=null;
let closedYear='all',closedSearch='',closedReport=null;
function resetReturns(){returnsRange='all';returnsFrom=returnsTo=returnsSearch='';returnsStatus='all';returnsSort='total';returnsSelected=null;returnsReport=null;closedYear='all';closedSearch='';closedReport=null;}
const returnClass=v=>v==null?'unknown':v>0?'positive':v<0?'negative':'neutral';
const returnNum=v=>'<span class="strong '+returnClass(v)+'">'+signed(v)+'</span>';
// Preserve the distinction between local unrealized performance and the
// cumulative economic result in EUR. The color follows the native price
// only if the total in euros cannot be calculated.
function returnsSignal(r){
 const x=BurtsaReturns.returnSignal(r),label=x.scope==='unknown'?'Sin valoración suficiente':x.scope==='latent'?statusLabel[returnClass(x.value)]+' latente en '+x.currency+' · total EUR pendiente':statusLabel[returnClass(x.value)]+' total en EUR';
 return `<span class="status-light ${returnClass(x.value)}" role="img" aria-label="${esc(label)}" title="${esc(label)}"></span>${x.scope==='latent'?'<span class="returns-local-signal">'+esc(x.currency)+'</span>':''}`;
}
function returnsLocalReason(n){
 return n.reason==='noQuote'?'Sin cotización en '+n.currency:n.reason==='differentCurrency'?'Cotización en otra divisa':n.reason==='missingCost'?'Falta precio original de compra en '+n.currency:'';
}
function returnsLatentCell(r){
 const n=r.native,q=r.position?.quote;
 if(!n)return returnNum(r.latent)+(q?'<span class="position-cost">'+date(q.date)+'</span>':r.open?'<span class="position-cost">Sin cotización</span>':'');
 const fallback=r.latent===null,local=n.gain!==null?`<span class="strong ${returnClass(n.gain)}">${localSigned(n.gain,n.currency)}</span>`:'<span class="unknown">— '+esc(n.currency)+'</span>';
 return `<div class="returns-latent-cell">${fallback?local:'<span>'+returnNum(r.latent)+'</span>'+local}${!fallback&&n.pct!==null?'<span class="returns-native-pct '+returnClass(n.gain)+'">'+percent(n.pct)+' latente en '+esc(n.currency)+'</span>':''}${n.avg!==null?'<span class="position-cost">Compra media: '+localMoney(n.avg,n.currency,true)+'</span>':''}${n.price!==null?'<span class="position-cost">Cot.: '+localMoney(n.price,n.currency,true)+' · '+date(n.date)+'</span>':''}${fallback?'<span class="position-cost returns-fx-pending">EUR pendiente</span>':''}${n.reason?'<span class="position-cost">'+esc(returnsLocalReason(n))+'</span>':''}</div>`;
}
function returnsPctCell(r){
 if(r.pct!==null)return '<span class="'+returnClass(r.pct)+'">'+percent(r.pct)+'</span>';
 if(r.native?.pct!==null&&r.native?.pct!==undefined)return '<span class="strong '+returnClass(r.native.gain)+'">'+percent(r.native.pct)+'</span><span class="position-cost">Latente '+esc(r.native.currency)+'<br>Total EUR pendiente</span>';
 return '—';
}
function returnRange(){
 const today=M.dateToday();
 if(returnsRange==='all')return null;
 if(returnsRange==='custom')return {from:returnsFrom,to:returnsTo};
 return {from:returnsRange+'-01-01',to:returnsRange===today.slice(0,4)?today:returnsRange+'-12-31'};
}
function returnsRows(){
 const q=returnsSearch.trim().toLocaleLowerCase('es');
 return (returnsReport?.rows||[]).filter(r=>(returnsStatus==='all'||r.state===returnsStatus)&&(!q||[r.ticker,r.name,r.isin].join(' ').toLocaleLowerCase('es').includes(q))).sort((a,b)=>{
  if(returnsSort==='name')return a.name.localeCompare(b.name,'es');
  if(returnsSort==='asc'||returnsSort==='total'){if(a.total==null&&b.total!=null)return 1;if(b.total==null&&a.total!=null)return -1;return (returnsSort==='asc'?1:-1)*((a.total??a.known)-(b.total??b.known))||a.name.localeCompare(b.name,'es');}
  return b.dividend-a.dividend||a.name.localeCompare(b.name,'es');
 });
}
function returnMetric(label,amount,sub,sign=true){return '<div class="metric"><div class="label">'+esc(label)+'</div><div class="value '+(sign?returnClass(amount):'')+'">'+(sign?signed(amount):money(amount))+'</div><div class="sub">'+esc(sub)+'</div></div>';}
const returnState=r=>r.state==='open'?'Abierta':r.state==='closed'?'Cerrada':'Solo dividendos';
function renderReturns(){
 const today=M.dateToday(),year=Number(today.slice(0,4)),oldest=[...data().purchases,...data().sales,...data().dividends].reduce((n,x)=>Math.min(n,Number(x.date.slice(0,4))),year),years=Array.from({length:year-oldest+1},(_,i)=>String(year-i));
 if(!returnsFrom)returnsFrom=(years.at(-1)||today.slice(0,4))+'-01-01';if(!returnsTo)returnsTo=today;
 if(returnsRange!=='all'&&returnsRange!=='custom'&&!years.includes(returnsRange))returnsRange='all';
 returnsReport=BurtsaReturns.report(M,data(),returnRange());
 $('#returns').innerHTML=pageHead('Rentabilidad','Resultado por valor desde la primera inversión, incluidas las posiciones vendidas.',btn(refreshBusy?'Actualizando…':'Actualizar cotizaciones','marketRefresh','ghost',refreshBusy?'disabled':'')+btn('Exportar CSV','returnsExport','ghost'))+
 `<div class="panel panel-pad returns-filter"><div class="returns-filter-fields"><label>Período<select id="returnsPeriod"><option value="all">Desde el inicio</option>${years.map(y=>'<option value="'+y+'">'+y+'</option>').join('')}<option value="custom">Intervalo personalizado</option></select></label><div id="returnsCustom" class="returns-date-fields" ${returnsRange==='custom'?'':'hidden'}><label>Desde<input id="returnsStart" type="date" min="1900-01-01" max="${today}" value="${esc(returnsFrom)}"></label><label>Hasta<input id="returnsEnd" type="date" min="1900-01-01" max="${today}" value="${esc(returnsTo)}"></label>${btn('Aplicar','returnsApply','primary')}</div><label>Posición ${returnsRange==='all'?'actual':'al cierre del período'}<select id="returnsStatus"><option value="all">Todas</option><option value="open">Abiertas</option><option value="closed">Cerradas</option><option value="dividendOnly">Solo dividendos</option></select></label><label>Buscar valor<input type="search" id="returnsSearch" placeholder="Nombre o símbolo" value="${esc(returnsSearch)}"></label><label>Ordenar<select id="returnsSort"><option value="total">Mayor resultado</option><option value="asc">Menor resultado</option><option value="name">Nombre A–Z</option><option value="dividend">Más dividendos</option></select></label></div><p class="market-help returns-scope">${returnsReport.all?'Resultado económico acumulado en EUR, antes de impuestos sobre ventas. El resultado latente en la divisa original también se muestra cuando está disponible. Incluye dividendos netos confirmados.':'Ventas por FIFO y dividendos cobrados entre '+date(returnsReport.from)+' y '+date(returnsReport.to)+'. No se calcula la variación de mercado del período: no existen precios históricos por valor suficientes.'}</p></div><div id="returnsResults"></div><div id="returnsDetail"></div>`;
 $('#returnsPeriod').value=returnsRange;$('#returnsStatus').value=returnsStatus;$('#returnsSort').value=returnsSort;
 $('#returnsPeriod').onchange=e=>{returnsRange=e.target.value;returnsSelected=null;renderReturns();};
 $('#returnsStatus').onchange=e=>{returnsStatus=e.target.value;returnsSelected=null;refreshReturns();};
 $('#returnsSort').onchange=e=>{returnsSort=e.target.value;refreshReturns();};
 $('#returnsSearch').oninput=e=>{returnsSearch=e.target.value;refreshReturns();};
 refreshReturns();
}
function refreshReturns(){
 const report=returnsReport,rows=returnsRows(),s=BurtsaReturns.summary(M,rows,report.all);
 if(!rows.some(r=>r.ticker===returnsSelected))returnsSelected=null;
 const totalLabel=report.all?'Resultado total':'Resultado realizado + dividendos';
 $('#returnsResults').innerHTML='<div class="metrics returns-metrics">'+returnMetric(totalLabel,s.total,s.missing?'Incompleto · subtotal conocido '+signed(s.known):report.all?(s.pct==null?'Resultado acumulado':percent(s.pct)+' sobre compras acumuladas'):'Sin variación latente del período')+returnMetric('Resultado realizado',s.realized,'Ventas netas menos coste FIFO')+returnMetric(s.missing?'Latente conocido en EUR':'Resultado latente EUR',report.all&&(!s.missing||rows.some(r=>r.open&&r.latent!==null))?s.latent:null,report.all?s.missing?s.missing+(s.missing===1?' valor sin valoración en EUR':' valores sin valoración en EUR'):'Posiciones abiertas a última cotización':'No calculado para períodos históricos')+returnMetric('Dividendos netos',s.dividend,'Solo cobros confirmados')+'</div>'+
 (s.missing?`<div class="notice warning">${s.missing===1?'Hay 1 valor abierto sin cotización en euros.':'Hay '+s.missing+' valores abiertos sin cotización en euros.'} Se muestra el resultado latente en su divisa cuando hay precios de compra y cotización comparables. Los importes en distintas monedas no se suman al total EUR.</div>`:'')+
 `<div class="panel table-panel"><div class="panel-head"><div><h2>Resultados por valor</h2><p>${rows.length} de ${report.rows.length} valores · ${report.all?'Desde el inicio':date(report.from)+' – '+date(report.to)}</p></div></div>${rows.length?`<div class="table-scroll"><table class="returns-table"><thead><tr><th class="center">Estado</th><th class="left">Activo</th><th>Compras EUR</th><th>Realizado</th>${report.all?'<th>Latente<br>EUR / divisa</th>':''}<th>Dividendos<br>netos</th><th>${report.all?'Total EUR':'Realizado + dividendos'}</th>${report.all?'<th>Rentab.<br>acumulada</th>':''}<th>Detalle</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.ticker===returnsSelected?'returns-active':''}"><td class="center">${returnsSignal(r)}</td><td class="left">${assetCell(r)}<span class="position-cost">${returnState(r)}</span></td><td>${money(r.invested)}</td><td>${returnNum(r.realized)}</td>${report.all?'<td>'+returnsLatentCell(r)+'</td>':''}<td>${returnNum(r.dividend)}</td><td>${returnNum(r.total)}${r.total===null?'<span class="position-cost">Conocido: '+signed(r.known)+'</span>':''}</td>${report.all?'<td>'+returnsPctCell(r)+'</td>':''}<td>${btn('Ver','returnsDetail','small ghost','data-id="'+esc(r.ticker)+'" aria-expanded="'+(r.ticker===returnsSelected)+'"')}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty-chart">No hay valores que coincidan con el período y los filtros.</div>'}<div class="table-footer"><span>${report.all?'Rentabilidad acumulada: resultado total EUR / suma de compras (no anualizada). Si falta cambio, el porcentaje y el semáforo identificados con la divisa se refieren solo a la posición abierta.':'Los resultados de ventas conservan su coste FIFO original aunque la compra sea anterior al período.'}</span></div></div>`;
 renderReturnsDetail();
}
function returnsOps(r){
 const rows=[
  ...r.purchases.map(p=>({date:p.date,kind:'Compra',qty:num.format(p.qty),amount:-M.cost(p),result:null,fee:p.fee,info:p.broker||'—'})),
  ...r.sales.map(s=>({date:s.date,kind:s.splitCash?'Liquidación de fracción':'Venta',qty:num.format(s.qty),amount:s.net,result:s.gain,fee:s.fee,info:s.splitCash?'Contrasplit':s.broker||'—'})),
  ...r.dividends.map(d=>({date:d.date,kind:'Dividendo',qty:'—',amount:M.dividendNet(d),result:M.dividendNet(d),fee:d.fee,info:'Retenciones: '+money(d.domestic+d.foreign)})),
  ...r.splits.map(s=>({date:s.date,kind:s.newShares>s.oldShares?'Split':'Contrasplit',qty:num.format(s.before)+' → '+num.format(s.after),amount:null,result:null,fee:null,info:s.newShares+':'+s.oldShares}))
 ].sort((a,b)=>b.date.localeCompare(a.date)||a.kind.localeCompare(b.kind));
 return rows.length?`<div class="table-scroll"><table><thead><tr><th class="left">Fecha</th><th class="left">Operación</th><th>Títulos</th><th>Flujo neto EUR</th><th>Comisión</th><th>Resultado EUR</th><th class="left">Detalle</th></tr></thead><tbody>${rows.map(o=>`<tr><td class="left">${date(o.date)}</td><td class="left">${esc(o.kind)}</td><td>${esc(o.qty)}</td><td>${signed(o.amount)}</td><td>${money(o.fee)}</td><td>${returnNum(o.result)}</td><td class="left">${esc(o.info)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty-chart">No hay operaciones registradas en este período.</div>';
}
function renderReturnsDetail(){
 const dest=$('#returnsDetail'),r=returnsReport.rows.find(r=>r.ticker===returnsSelected);
 if(!r){dest.innerHTML='';return;}
 const all=returnsReport.all,p=r.position;
 const bars=[['Ventas realizadas',r.realized],...(all?[['Posición abierta',r.latent]]:[]),['Dividendos confirmados',r.dividend]],max=Math.max(1,...bars.map(x=>Math.abs(x[1]??0)));
 const yearRows=BurtsaReturns.years(M,r);
 dest.innerHTML=`<div class="panel table-panel returns-company" tabindex="-1" id="returnsCompany"><div class="panel-head"><div>${assetCell(r)}<p>${returnState(r)} · ${all?'Desde el inicio':date(returnsReport.from)+' – '+date(returnsReport.to)}</p></div>${btn('Cerrar detalle','returnsClose','small ghost')}</div><div class="returns-detail-body"><div class="metrics returns-detail-metrics">${returnMetric('Compras acumuladas en el período',r.invested,r.purchases.length+(r.purchases.length===1?' compra':' compras'),false)}${returnMetric('Ventas netas',r.netSales,r.sales.length+(r.sales.length===1?' venta / liquidación':' ventas / liquidaciones'),false)}${returnMetric(all?'Resultado total':'Realizado + dividendos',r.total,r.total===null?'Subtotal conocido '+signed(r.known):all?(r.pct===null?'Sin base de compras':percent(r.pct)+' sobre compras'):'Sin variación latente del período')}${returnMetric('Comisiones registradas',r.fees,'Incluidas en los resultados; no se restan otra vez',false)}</div>
 <div class="returns-detail-grid"><div class="returns-box"><h3>Origen del resultado (EUR)</h3>${bars.map(([label,v])=>`<div class="returns-bar"><span>${esc(label)}</span><strong class="${returnClass(v)}">${signed(v)}</strong><div class="return-track"><i class="return-fill" style="left:${v==null||v>=0?50:50-Math.abs(v)/max*50}%;width:${v==null?0:Math.abs(v)/max*50}%;background:var(--${v<0?'red':v>0?'green':'yellow'})"></i></div></div>`).join('')}</div><div class="returns-box"><h3>Posición ${all?'actual':'al cierre del período'}</h3><dl><div><dt>Títulos comprados¹</dt><dd>${num.format(r.purchases.reduce((n,x)=>n+x.qty,0))}</dd></div><div><dt>Títulos vendidos / liquidados¹</dt><dd>${num.format(r.sales.reduce((n,x)=>n+x.qty,0))}</dd></div><div><dt>Títulos restantes</dt><dd>${num.format(r.qty)}</dd></div><div><dt>Coste restante FIFO</dt><dd>${money(r.remainingCost)}</dd></div>${all?'<div><dt>Valor de mercado EUR</dt><dd>'+money(r.open?p?.value??null:0)+'</dd></div>':''}${r.native?`<div><dt>Precio medio de compra (${esc(r.native.currency)})</dt><dd>${localMoney(r.native.avg,r.native.currency,true)}</dd></div><div><dt>Última cotización (${esc(r.native.currency)})</dt><dd>${localMoney(r.native.price,r.native.currency,true)}${r.native.date?'<span class="position-cost">'+date(r.native.date)+'</span>':''}</dd></div><div><dt>Valor de mercado (${esc(r.native.currency)})</dt><dd>${localMoney(r.native.value,r.native.currency)}</dd></div><div><dt>Resultado latente en ${esc(r.native.currency)}</dt><dd class="${returnClass(r.native.gain)}">${localSigned(r.native.gain,r.native.currency)}${r.native.pct!==null?'<span class="position-cost">'+percent(r.native.pct)+'</span>':''}${r.native.reason?'<span class="position-cost">'+esc(returnsLocalReason(r.native))+'</span>':''}</dd></div>`:''}${all&&p?'<div><dt>Última cotización</dt><dd>'+esc(quoteMeta(p.nativeQuote||p.quote))+'</dd></div>':''}<div><dt>Dividendos netos</dt><dd>${money(r.dividend)}</dd></div></dl><p class="market-help">¹ Unidades registradas en el período; no se reexpresan las operaciones previas al split.</p></div></div>
 <h3 class="returns-section-title">Evolución por ejercicio${all?'':' (dentro del intervalo)'}</h3>${yearRows.length?`<div class="table-scroll"><table><thead><tr><th class="left">Ejercicio</th><th>Compras</th><th>Ventas netas</th><th>Realizado</th><th>Dividendos netos</th><th>Realizado + dividendos</th></tr></thead><tbody>${yearRows.map(y=>`<tr><td class="left">${esc(y.year)}</td><td>${money(y.buys)}</td><td>${money(y.sales)}</td><td>${returnNum(y.realized)}</td><td>${returnNum(y.dividend)}</td><td>${returnNum(y.result)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="muted">Sin operaciones en el período.</p>'}<p class="market-help">Evolución de operaciones registradas; no se inventan precios históricos por empresa.</p>
 <h3 class="returns-section-title">Historial de operaciones</h3>${returnsOps(r)}<p class="market-help">Las unidades de cada compra y venta se muestran tal como se registraron; los splits cambian los títulos restantes sin cambiar el coste de los lotes. Solo se incluyen dividendos confirmados, netos de retenciones y gastos.</p></div></div>`;
}
function returnsAction(a,id){
 if(a==='returnsApply'){
  const from=$('#returnsStart').value,to=$('#returnsEnd').value;
  if(!M.validDate(from)||!M.validDate(to)||from>to){toast('Indica un intervalo válido, sin fechas futuras.',true);return true;}
  returnsFrom=from;returnsTo=to;returnsRange='custom';returnsSelected=null;renderReturns();return true;
 }
 if(a==='returnsDetail'){returnsSelected=id;refreshReturns();const el=$('#returnsCompany');el?.focus({preventScroll:true});el?.scrollIntoView({block:'start',behavior:'smooth'});return true;}
 if(a==='returnsClose'){const previous=returnsSelected;returnsSelected=null;refreshReturns();$$('[data-action="returnsDetail"]').find(b=>b.dataset.id===previous)?.focus();return true;}
 if(a==='returnsExport'){
  const r=returnsReport;if(!r)return true;
  csv('burtsa-'+state.mode+'-rentabilidad.csv',[['Desde','Hasta','Símbolo','Activo','ISIN','Estado al cierre','Compras EUR','Ventas netas EUR','Realizado EUR','Latente EUR (solo desde inicio)','Dividendos netos EUR',r.all?'Total EUR':'Realizado + dividendos EUR','Subtotal conocido EUR','Rentabilidad acumulada %','Comisiones ya incluidas EUR','Fecha cotización','Títulos restantes','Coste restante EUR','Divisa original','Precio medio en divisa','Cotización en divisa','Fecha cotización en divisa','Valor en divisa','Resultado latente en divisa','Rentabilidad latente en divisa %','Estado latente en divisa'],...returnsRows().map(x=>[r.all?'Desde inicio':r.from,r.to,x.ticker,x.name,x.isin,returnState(x),csvNum(x.invested),csvNum(x.netSales),csvNum(x.realized),csvNum(x.latent),csvNum(x.dividend),csvNum(x.total),csvNum(x.known),csvNum(x.pct),csvNum(x.fees),(x.position?.nativeQuote||x.position?.quote)?.date||'',csvNum(x.qty),csvNum(x.remainingCost),x.native?.currency??'',csvNum(x.native?.avg),csvNum(x.native?.price),x.native?.date??'',csvNum(x.native?.value),csvNum(x.native?.gain),csvNum(x.native?.pct),x.native?.status??''])]);return true;
 }
 return false;
}

// Posiciones cerradas: read-only history of fully sold holding cycles, with
// the realized plusvalía/minusvalía of each. Filtered by closing year so a
// past exercise never mixes with the current one. Open positions (including
// a rebuy after selling out) stay in Mi cartera; nothing latent is shown here.
function closedRows(){
 const q=closedSearch.trim().toLocaleLowerCase('es');
 return (closedReport||[]).filter(r=>(closedYear==='all'||r.closeYear===closedYear)&&(!q||[r.ticker,r.name,r.isin].join(' ').toLocaleLowerCase('es').includes(q)));
}
function renderClosed(){
 closedReport=BurtsaReturns.closedPositions(M,data());
 const years=[...new Set(closedReport.map(r=>r.closeYear))].sort().reverse();
 if(closedYear!=='all'&&!years.includes(closedYear))closedYear='all';
 $('#closed').innerHTML=pageHead('Posiciones cerradas','Histórico de valores vendidos del todo, con la plusvalía o minusvalía realizada de cada ciclo. No se mezcla con las posiciones abiertas de Mi cartera.')+
 `<div class="panel panel-pad returns-filter"><div class="returns-filter-fields"><label>Ejercicio de cierre<select id="closedYear"><option value="all">Todos los ejercicios</option>${years.map(y=>'<option value="'+y+'">'+y+'</option>').join('')}</select></label><label>Buscar valor<input type="search" id="closedSearch" placeholder="Nombre o símbolo" value="${esc(closedSearch)}"></label></div><p class="market-help returns-scope">Cada ciclo cerrado se muestra por separado: si un valor se vendió del todo y luego se recompró, aquí queda el ciclo cerrado y la posición actual sigue en Mi cartera, sin duplicar el resultado latente. Las ventas parciales de una posición aún abierta no aparecen aquí; están en Rentabilidad y Operaciones.</p></div><div id="closedResults"></div>`;
 $('#closedYear').value=closedYear;
 $('#closedYear').onchange=e=>{closedYear=e.target.value;refreshClosed();};
 $('#closedSearch').oninput=e=>{closedSearch=e.target.value;refreshClosed();};
 refreshClosed();
}
function refreshClosed(){
 const rows=closedRows(),all=closedReport||[];
 const sum=k=>M.cents(rows.reduce((n,r)=>n+r[k],0));
 const invested=sum('invested'),realized=sum('realized'),dividend=sum('dividend'),total=sum('total');
 const scope=closedYear==='all'?'todos los ejercicios':'el ejercicio '+closedYear;
 const metrics='<div class="metrics returns-metrics">'+
  '<div class="metric"><div class="label">Posiciones cerradas</div><div class="value">'+rows.length+'</div><div class="sub">Ciclos vendidos del todo en '+esc(scope)+'</div></div>'+
  returnMetric('Plusvalía / minusvalía realizada',realized,'Ventas netas menos coste FIFO, comisiones incluidas')+
  returnMetric('Dividendos netos',dividend,'Solo cobros confirmados del ciclo')+
  returnMetric('Resultado total',total,invested>0?percent(100*total/invested)+' sobre las compras del ciclo':'Realizado más dividendos')+'</div>';
 let body;
 if(!all.length){
  body=`<div class="panel"><div class="empty-state"><div class="empty-glyph">✓</div><h3>Aún no hay posiciones cerradas</h3><p>Cuando vendas del todo un valor, aparecerá aquí con su plusvalía o minusvalía realizada, agrupada por el ejercicio en que se cerró. Mientras tanto, tus posiciones abiertas están en Mi cartera.</p></div></div>`;
 }else if(!rows.length){
  body=`<div class="panel"><div class="empty-state"><div class="empty-glyph">✓</div><h3>Sin posiciones cerradas que mostrar</h3><p>No hay ciclos cerrados en ${esc(scope)}${closedSearch.trim()?' que coincidan con la búsqueda':''}. Prueba con otro ejercicio.</p></div></div>`;
 }else{
  body=`<div class="panel table-panel"><div class="panel-head"><div><h2>Histórico de posiciones cerradas</h2><p>${rows.length} de ${all.length} ${all.length===1?'ciclo cerrado':'ciclos cerrados'} · ${closedYear==='all'?'Todos los ejercicios':'Cerradas en '+closedYear}</p></div></div><div class="table-scroll"><table class="returns-table closed-table"><thead><tr><th class="left">Activo</th><th>Primera compra</th><th>Cierre<br>(última venta)</th><th>Compras EUR</th><th>Ventas netas EUR</th><th>Dividendos<br>netos</th><th>Plusvalía /<br>minusvalía</th><th>Resultado<br>total</th><th>Rentab. sobre<br>compras</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="left">${assetCell(r)}${r.currentlyOpen?'<span class="position-cost">Recomprada: la posición actual sigue en Mi cartera</span>':r.reopened?'<span class="position-cost">Ciclo anterior de un valor recomprado después</span>':''}</td><td>${date(r.firstBuy)}<span class="position-cost">${r.purchaseCount} ${r.purchaseCount===1?'compra':'compras'}</span></td><td>${date(r.lastSale)}<span class="position-cost">${r.saleCount} ${r.saleCount===1?'venta':'ventas'}</span></td><td>${money(r.invested)}</td><td>${money(r.netSales)}</td><td>${returnNum(r.dividend)}</td><td>${returnNum(r.realized)}</td><td>${returnNum(r.total)}</td><td><span class="${returnClass(r.pct)}">${percent(r.pct)}</span></td></tr>`).join('')}</tbody></table></div><div class="table-footer"><span>Rentabilidad sobre compras: resultado total (realizado más dividendos netos) dividido entre lo comprado en el ciclo, no anualizada y antes de impuestos. El ejercicio de cierre es el de la última venta; para la declaración, el detalle fiscal sigue en Informes.</span></div></div>`;
 }
 $('#closedResults').innerHTML=metrics+body;
}
