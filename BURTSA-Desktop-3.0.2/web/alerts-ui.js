/* User-defined price alerts. All checks use stored quotes, not external orders. */
const alertAsset=t=>allAssets().find(p=>p.ticker===t)||marketAssets().find(p=>p.ticker===t);
const alertName=t=>alertAsset(t)?.name||t;
const alertPrice=(v,c)=>localMoney(v,c,true);
const alertCondition=a=>(a.direction==='above'?'≥ ':'≤ ')+alertPrice(a.target,a.currency);
const alertStatus=(a,open)=>a.status==='triggered'?'Alcanzada':a.status==='paused'?'Pausada':!a.watch&&!open.has(a.ticker)?'Sin posición abierta':'Activa';
const alertActive=()=>data().alerts?.some(a=>a.status==='armed')||false;
function alertSummary(){
 const alerts=data().alerts||[],open=new Set(pos().map(p=>p.ticker)),reached=alerts.filter(a=>a.status==='triggered'),active=alerts.filter(a=>a.status==='armed'&&(a.watch||open.has(a.ticker)));
 if(!alerts.length)return '';
 return `<div class="panel panel-pad alert-overview"><div><h2>Alertas de precios</h2><p>${active.length} activas · ${reached.length} alcanzadas</p>${reached.length?`<div class="alert-mini">${reached.slice(0,3).map(a=>`<span><b>${esc(alertName(a.ticker))}</b> · ${alertCondition(a)} · precio ${alertPrice(a.hit.price,a.currency)} (${date(a.hit.date)})</span>`).join('')}</div>`:''}</div>${btn('Ver alertas','alerts','ghost small')}</div>`;
}
function alertDefaultCurrency(asset){
 const q=data().nativeQuotes?.[asset.ticker]||data().quotes?.[asset.ticker];if(q?.currency)return M.fxCurrency(q.currency);
 const known=Catalog.exact(asset);return M.fxCurrency(known?.currency||asset.fx?.currency||asset.local?.currency||'EUR');
}
function openAlert(ticker=null,id=null){
 const old=id?(data().alerts||[]).find(a=>a.id===id):null;if(id&&!old)return;
 const assets=pos();if(old&&!assets.some(p=>p.ticker===old.ticker))assets.push(alertAsset(old.ticker)||{ticker:old.ticker,name:old.ticker});
 if(!assets.length){toast('Registra primero una compra para crear una alerta.',true);return;}
 const selected=assets.find(p=>p.ticker===(old?.ticker||ticker))||assets[0],currency=old?.currency||alertDefaultCurrency(selected),mode=state.mode;
 modal(old?'Editar alerta':'Nueva alerta de precio',`<p class="modal-sub">El aviso se comprueba con las cotizaciones actualizadas mientras BURTSA está abierto. Es un aviso, no una orden de compra o venta.</p><form id="alertForm"><div class="form-grid"><label class="full">Activo<select name="ticker" required>${assets.map(p=>`<option value="${esc(p.ticker)}" ${p.ticker===selected.ticker?'selected':''}>${esc(p.name)} · ${esc(p.ticker)}</option>`).join('')}</select></label><label>Divisa<select name="currency">${currencyOptions(currency)}</select></label><label>Condición<select name="direction"><option value="above" ${old?.direction!=='below'?'selected':''}>Al alcanzar o superar</option><option value="below" ${old?.direction==='below'?'selected':''}>Al alcanzar o bajar de</option></select></label>${field('Precio objetivo por título','target',old?.target??'','type="number" step="any" min="0.000001" max="1000000000" required')}<div class="alert-current" id="alertCurrent"></div></div><p class="market-help">Una vez alcanzado el objetivo, el aviso queda registrado y no se repite hasta que lo reactives.</p><div id="formError" class="form-error" role="alert"></div><div class="modal-actions"><button type="button" class="button ghost" data-action="close">Cancelar</button><button type="submit" class="button primary">Guardar alerta</button></div></form>`);
 const f=$('#alertForm'),els=f.elements;
 function update(){const q=M.alertQuote(data(),els.ticker.value,els.currency.value);$('#alertCurrent').innerHTML=q?`<span>Último precio registrado</span><strong>${alertPrice(q.price,els.currency.value)}</strong><small>${date(q.date)} · ${esc(q.source)}</small>`:'<span>No hay una cotización en esta divisa.</span>';}
 els.ticker.addEventListener('change',()=>{const p=assets.find(a=>a.ticker===els.ticker.value);els.currency.value=alertDefaultCurrency(p);update();});els.currency.addEventListener('change',update);update();
 f.onsubmit=e=>{e.preventDefault();try{if(mode!==state.mode)throw Error('La cartera ha cambiado.');const v=new FormData(f),next=clone(),a=M.validateAlert({id:old?.id||M.newID(),ticker:v.get('ticker'),currency:v.get('currency'),direction:v.get('direction'),target:Number(v.get('target')),status:'armed'});next.alerts??=[];if(old){const i=next.alerts.findIndex(a=>a.id===id);if(i<0)throw Error('La alerta ya no existe.');next.alerts[i]=a;}else next.alerts.push(a);if(commit(next,'Alerta guardada.'))closeModal();}catch(e){err(e.message);}};
}
function renderAlerts(){
 const rows=data().alerts||[],p=pos(),open=new Set(p.map(x=>x.ticker)),active=rows.filter(a=>a.status==='armed'&&(a.watch||open.has(a.ticker))).length,reached=rows.filter(a=>a.status==='triggered').length;
 $('#alerts').innerHTML=pageHead('Alertas de precios','Define tus propios precios objetivo por activo y divisa.',btn('＋ Nueva alerta','addAlert','primary',p.length?'':'disabled')+btn(refreshBusy?'Actualizando…':'Actualizar cotizaciones','marketRefresh','ghost',refreshBusy||!marketAssets().length?'disabled':''))+`<div class="metrics alert-metrics"><div class="metric"><div class="label">Alertas activas</div><div class="value">${active}</div><div class="sub">Pendientes de alcanzar</div></div><div class="metric"><div class="label">Objetivos alcanzados</div><div class="value positive">${reached}</div><div class="sub">Avisos guardados</div></div><div class="metric"><div class="label">Otras alertas</div><div class="value">${rows.length-active-reached}</div><div class="sub">Pausadas o sin posición</div></div></div><div class="panel table-panel"><div class="panel-head"><div><h2>Mis alertas</h2><p>${rows.length} ${rows.length===1?'alerta configurada':'alertas configuradas'}</p></div></div>${rows.length?`<div class="table-scroll"><table class="alerts-table"><thead><tr><th class="left">Activo</th><th class="left">Objetivo</th><th>Último precio</th><th class="left">Estado</th><th class="left">Aviso</th><th>Acciones</th></tr></thead><tbody>${[...rows].sort((a,b)=>(a.status==='triggered'?0:a.status==='armed'?1:2)-(b.status==='triggered'?0:b.status==='armed'?1:2)).map(a=>{const q=M.alertQuote(data(),a.ticker,a.currency),id=esc(a.id);return `<tr><td class="left"><strong>${esc(alertName(a.ticker))}</strong><span class="position-cost">${esc(a.ticker)} · ${esc(a.currency)}${a.watch?' · Seguimiento':''}</span></td><td class="left strong">${alertCondition(a)}</td><td>${q?alertPrice(q.price,a.currency)+'<span class="position-cost">'+date(q.date)+'</span>':'—'}</td><td class="left"><span class="alert-state ${a.status==='triggered'?'reached':a.status==='armed'&&(a.watch||open.has(a.ticker))?'armed':'paused'}">${alertStatus(a,open)}</span></td><td class="left">${a.hit?`<strong>${alertPrice(a.hit.price,a.currency)}</strong><span class="position-cost">Cotización ${date(a.hit.date)}</span><span class="position-cost">Aviso ${marketTime(a.hit.detectedAt)}</span>`:'—'}</td><td><div class="table-btns">${btn('Editar','editAlert','ghost small',`data-id="${id}"`)}${a.status==='armed'?btn('Pausar','pauseAlert','ghost small',`data-id="${id}"`):btn('Reactivar','rearmAlert','ghost small',`data-id="${id}" ${a.watch||open.has(a.ticker)?'':'disabled'}`)}${btn('Eliminar','deleteAlert','ghost small',`data-id="${id}"`)}</div></td></tr>`;}).join('')}</tbody></table></div>`:'<div class="empty-state"><h3>No tienes alertas configuradas</h3><p>Elige una posición o añade un valor en Seguimiento.</p>'+btn('Crear primera alerta','addAlert','primary',p.length?'':'disabled')+' '+btn('Ir a seguimiento','watchlist','ghost')+'</div>'}</div><div class="notice">Las alertas son avisos dentro de BURTSA. Se comprueban al registrar o actualizar las cotizaciones: la app debe estar abierta y visible para actualizar automáticamente. Se utiliza la última cotización disponible, con su fecha y moneda; puede tener retraso. No se consultan posiciones cerradas salvo valores añadidos a Seguimiento.</div>`;
}
// System notifications card for Configuración. Opt-in: the Android
// permission is requested only when the user turns this on.
function notificationCard(){
 const on=Notifications.enabled(),s=Notifications.status();
 const state=!on?'Desactivadas. Solo verás el aviso dentro de BURTSA.'
  :s==='granted'?'Activadas. Te avisaremos con una notificación del sistema cuando una alerta alcance su objetivo, aunque BURTSA esté minimizada.'
  :s==='prompt'?'Activadas, pero falta el permiso del sistema para mostrar notificaciones.'
  :s==='denied'?'Activadas, pero el sistema tiene bloqueadas las notificaciones de BURTSA. Permítelas en los ajustes del sistema para recibir los avisos.'
  :'Las notificaciones del sistema no están disponibles en este dispositivo.';
 return `<div class="panel panel-pad settings-card"><h2>Notificaciones de alertas</h2><p>${state}</p><p>Una notificación por cada grupo de alertas alcanzadas a la vez; no se repite mientras el precio siga más allá del objetivo. Al pulsarla se abre BURTSA en tus alertas. Las cotizaciones se siguen comprobando solo con BURTSA abierto.</p><label class="check-label"><input type="checkbox" id="notifyToggle" ${on?'checked':''}> Avisarme con notificaciones del sistema</label>${on&&s==='prompt'?btn('Permitir notificaciones','notifyRequest','primary'):''}${on&&s==='granted'?btn('Enviar notificación de prueba','notifyTest','ghost'):''}</div>`;
}
function connectNotifications(){
 const t=$('#notifyToggle');if(!t)return;
 t.addEventListener('change',()=>{const s=Notifications.setEnabled(t.checked);render();toast(!t.checked?'Notificaciones de alertas desactivadas.':s==='granted'?'Notificaciones de alertas activadas.':s==='prompt'?'Acepta el permiso del sistema para recibir notificaciones.':'El sistema tiene bloqueadas las notificaciones de BURTSA.',t.checked&&s==='denied');});
}
function alertAction(a,id){
 if(a==='notifyRequest'){Notifications.request();return true;}
 if(a==='notifyTest'){toast(Notifications.test()?'Notificación de prueba enviada.':'No se pudo enviar la notificación de prueba.',false);return true;}
 if(a==='addAlert'){openAlert(id||null);return true;}
 if(a==='editAlert'){const row=data().alerts?.find(x=>x.id===id);if(row?.watch)openWatch(id);else openAlert(null,id);return true;}
 if(a==='addWatch'){openWatch();return true;}
 if(a==='editWatch'){openWatch(id);return true;}
 if(a==='watchQuote'){openWatchQuote(id);return true;}
 if(!['pauseAlert','rearmAlert','deleteAlert'].includes(a))return false;
 const update=()=>{const next=clone(),row=next.alerts?.find(x=>x.id===id);if(!row)return;if(a==='deleteAlert')next.alerts=next.alerts.filter(x=>x.id!==id);else{row.status=a==='pauseAlert'?'paused':'armed';row.hit=null;}commit(next,a==='deleteAlert'?'Alerta eliminada.':a==='pauseAlert'?'Alerta pausada.':'Alerta reactivada; se comprobará con la próxima cotización.');};
 if(a==='deleteAlert')confirmation('¿Eliminar esta alerta de precio?',update);else update();return true;
}

// A watch is an alert on a concrete market listing, with no fictitious purchase.
function openWatch(id=null){
 const old=id?data().alerts?.find(a=>a.id===id&&a.watch):null;if(id&&!old)return;
 const mode=state.mode;let selected=old?{ticker:old.ticker,localTicker:old.ticker,...old.watch,googleSymbol:data().googleLinks?.[old.ticker]||''}:null;
 modal(old?'Editar seguimiento':'Añadir valor en seguimiento',`<p class="modal-sub">Elige un activo cotizado, indica su precio objetivo y BURTSA te avisará al alcanzarlo. No necesitas tener títulos comprados.</p>${old?'':pickerMarkup('watchPicker')}<form id="watchForm"><div class="watch-selected" id="watchSelected" role="status">${old?esc(old.watch.name)+' · '+esc(old.watch.marketName||old.ticker):'Selecciona un valor en el buscador.'}</div><div class="form-grid"><label>Divisa<select name="currency">${currencyOptions(old?.currency||'EUR')}</select></label><label>Avisar cuando el precio…<select name="direction"><option value="below" ${old?.direction!=='above'?'selected':''}>Alcance o baje del objetivo</option><option value="above" ${old?.direction==='above'?'selected':''}>Alcance o supere el objetivo</option></select></label>${field('Precio objetivo por título','target',old?.target??'','type="number" step="any" min="0.000001" max="1000000000" required')}<div class="alert-current" id="watchCurrent"></div></div><div class="form-error" id="formError" role="alert"></div><div class="modal-actions"><button type="button" class="button ghost" data-action="close">Cancelar</button><button type="submit" class="button primary" ${old?'':'disabled'}>Guardar seguimiento</button></div></form>`);
 const f=$('#watchForm'),els=f.elements;
 function update(){const q=selected&&M.alertQuote(data(),selected.localTicker,els.currency.value);$('#watchCurrent').innerHTML=q?`<span>Último precio registrado</span><strong>${alertPrice(q.price,els.currency.value)}</strong><small>${date(q.date)} · ${esc(q.source)}</small>`:'<span>Sin cotización registrada en esta divisa</span>';}
 if(!old)connectPicker('watchPicker','',x=>{selected=x;$('#watchSelected').textContent=x.name+' · '+x.marketName+' · '+(x.googleSymbol||x.ticker);const c=M.fxCurrency(x.currency||'')||alertDefaultCurrency(x);els.currency.innerHTML=currencyOptions(c);f.querySelector('[type=submit]').disabled=false;update();});els.currency.addEventListener('change',update);update();
 f.onsubmit=e=>{e.preventDefault();try{
  if(mode!==state.mode||!selected)throw Error('Selecciona el valor y su mercado.');
  const next=clone(),t=selected.localTicker,prior=allAssets().find(p=>p.ticker===t)||marketAssets().find(p=>p.ticker===t);
  if(!old&&prior&&(prior.type!==selected.type||(prior.isin&&selected.isin&&prior.isin!==selected.isin)||(G.symbolOK(selected.googleSymbol)&&G.symbolOK(G.link(prior,data()))&&selected.googleSymbol!==G.link(prior,data()))))throw Error('El símbolo coincide con otro valor de diferente mercado o ISIN. Selecciona la cotización correcta.');
  const a=M.validateAlert({id:old?.id||M.newID(),ticker:t,currency:els.currency.value,direction:els.direction.value,target:Number(els.target.value),status:'armed',watch:old?.watch||{name:selected.name,type:selected.type,isin:selected.isin||'',marketName:selected.marketName||'',currency:selected.currency||''}});
  if(next.alerts.some(x=>x.watch&&x.id!==a.id&&x.ticker===t&&x.currency===a.currency&&x.direction===a.direction&&x.target===a.target))throw Error('Ya existe un seguimiento con este mismo objetivo.');
  if(old){const i=next.alerts.findIndex(x=>x.id===id);if(i<0)throw Error('El seguimiento ya no existe.');next.alerts[i]=a;}
  else {
   next.alerts.push(a);
   if(G.symbolOK(selected.googleSymbol))next.googleLinks[t]=selected.googleSymbol;
   if(selected.eodhd!==false&&M.validTicker(selected.ticker)&&selected.ticker===selected.code+'.'+selected.exchange){const l=Market.inferred({ticker:selected.ticker,type:selected.type,isin:selected.isin});next.marketLinks[t]=M.validateMarketLink(l?{...selected,...l}:selected);}
  }
  if(commit(next,old?'Seguimiento actualizado.':'Valor añadido al seguimiento.')){
   closeModal();
   if(state.mode==='real'&&!refreshBusy&&driveWritable()&&(G.provider()==='google'&&googleConnected()||G.provider()==='eodhd'&&Market.getKey()))refreshMarket(t,false);
  }
 }catch(e){err(e.message);}};
}
function openWatchQuote(id){
 const a=data().alerts?.find(x=>x.id===id&&x.watch);if(!a)return;
 const q=M.alertQuote(data(),a.ticker,a.currency),mode=state.mode;
 modal('Registrar cotización en seguimiento',`<p class="modal-sub">${esc(a.watch.name)} · ${esc(a.currency)}. Introduce el precio actual y su fecha. Esta cotización también se utilizará en la cartera si tienes títulos del mismo valor.</p><form id="watchQuoteForm"><div class="form-grid">${field('Precio actual ('+esc(a.currency)+')','price',q?.price??'','type="number" min="0" max="1000000000" step="any" required')}${field('Fecha de cotización','date',M.dateToday(),`type="date" min="1900-01-01" max="${M.dateToday()}" required`)}</div><div class="form-error" id="formError" role="alert"></div><div class="modal-actions"><button type="button" class="button ghost" data-action="close">Cancelar</button><button type="submit" class="button primary">Guardar precio</button></div></form>`);
 const f=$('#watchQuoteForm');f.onsubmit=e=>{e.preventDefault();try{
  if(mode!==state.mode)throw Error('La cartera ha cambiado.');
  const next=clone(),price=Number(f.elements.price.value),day=f.elements.date.value;
  if(!next.alerts.some(x=>x.id===id&&x.watch))throw Error('El seguimiento ya no existe.');
  M.recordQuote(next,a.ticker,a.currency==='EUR'?{price,date:day}:{price:null,marketPrice:price,currency:a.currency,source:'Manual',date:day,fetchedAt:new Date().toISOString()});
  if(commit(next,'Cotización registrada.'))closeModal();
 }catch(e){err(e.message);}};
}
function renderWatchlist(){
 const rows=(data().alerts||[]).filter(a=>a.watch),active=rows.filter(a=>a.status==='armed').length,reached=rows.filter(a=>a.status==='triggered').length,open=new Set(pos().map(p=>p.ticker)),provider=G.provider(),canRefresh=state.mode==='real'&&provider!=='manual';
 $('#watchlist').innerHTML=pageHead('Seguimiento','Vigila los valores que te interesan sin necesidad de comprarlos.',btn('＋ Añadir valor','addWatch','primary')+(canRefresh?btn(refreshBusy?'Actualizando…':'Actualizar cotizaciones','marketRefresh','ghost',refreshBusy||!rows.length?'disabled':''):''))+
 `<div class="metrics alert-metrics"><div class="metric"><div class="label">Valores en seguimiento</div><div class="value">${new Set(rows.map(a=>a.ticker)).size}</div><div class="sub">${active} objetivos activos</div></div><div class="metric"><div class="label">Objetivos alcanzados</div><div class="value positive">${reached}</div><div class="sub">Avisos registrados</div></div><div class="metric"><div class="label">Pausados</div><div class="value">${rows.length-active-reached}</div><div class="sub">Pendientes de reactivar</div></div></div>
 ${marketRunMessage&&canRefresh?`<div class="notice" role="status">${esc(marketRunMessage)}</div>`:''}
 <div class="panel table-panel"><div class="panel-head"><div><h2>Mis valores vigilados</h2><p>${rows.length} ${rows.length===1?'objetivo configurado':'objetivos configurados'}</p></div></div>${rows.length?`<div class="table-scroll"><table class="alerts-table watch-table"><thead><tr><th class="left">Valor / mercado</th><th>Última cotización</th><th class="left">Precio objetivo</th><th>Variación hasta objetivo</th><th class="left">Estado</th><th class="left">Aviso</th><th>Acciones</th></tr></thead><tbody>${[...rows].sort((a,b)=>(a.status==='triggered'?0:a.status==='armed'?1:2)-(b.status==='triggered'?0:b.status==='armed'?1:2)).map(a=>{
  const q=M.alertQuote(data(),a.ticker,a.currency),id=esc(a.id),gap=q&&q.price>0?(a.target/q.price-1)*100:null,tag=a.status==='triggered'?'reached':a.status==='armed'?'armed':'paused',problem=marketErrors[a.ticker];
  return `<tr><td class="left">${assetCell({ticker:a.ticker,...a.watch})}<span class="position-cost">${esc(a.watch.marketName||'')} · ${esc(a.currency)}${open.has(a.ticker)?' · En cartera':''}</span></td><td class="strong">${q?alertPrice(q.price,a.currency)+'<span class="position-cost">'+date(q.date)+' · '+esc(q.source)+'</span>':'—'}${problem?`<span class="market-error">${esc(problem)}</span>`:''}</td><td class="left strong">${alertCondition(a)}</td><td>${gap==null?'—':percent(gap)}</td><td class="left"><span class="alert-state ${tag}">${alertStatus(a,open)}</span></td><td class="left">${a.hit?`<strong>${alertPrice(a.hit.price,a.currency)}</strong><span class="position-cost">Cotización ${date(a.hit.date)}</span><span class="position-cost">Aviso ${marketTime(a.hit.detectedAt)}</span>`:'—'}</td><td><div class="table-btns">${btn('Editar','editWatch','ghost small',`data-id="${id}"`)}${a.status==='armed'?btn('Pausar','pauseAlert','ghost small',`data-id="${id}"`):btn('Reactivar','rearmAlert','ghost small',`data-id="${id}"`)}${btn('Precio manual','watchQuote','ghost small',`data-id="${id}"`)}${btn('Eliminar','deleteAlert','ghost small',`data-id="${id}"`)}</div></td></tr>`;
 }).join('')}</tbody></table></div>`:'<div class="empty-state"><h3>Tu lista de seguimiento está vacía</h3><p>Añade un activo cotizado y el precio al que quieres que BURTSA te avise.</p>'+btn('Añadir primer valor','addWatch','primary')+'</div>'}</div><div class="notice">Los valores en seguimiento no se incluyen en el patrimonio ni en los informes de compras y ventas. Los avisos se comprueban al actualizar las cotizaciones; con BURTSA abierto y visible pueden comprobarse automáticamente si tienes activada la actualización periódica. Las cotizaciones pueden tener retraso. El aviso no ejecuta ninguna orden.</div>`;
}
