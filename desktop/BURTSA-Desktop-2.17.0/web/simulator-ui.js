/* Sale simulator is a read-only modal. A requested quote refresh uses the
   existing provider pipeline, including its timestamps and error handling. */
function simulatorCanRefresh(){
 if(state.mode==='demo')return {ok:false,why:'Demostración: las cotizaciones son ficticias.'};
 if(!driveWritable())return {ok:false,why:'Conecta Drive para actualizar cotizaciones guardadas.'};
 const provider=G.provider();
 if(provider==='manual')return {ok:false,why:'Cotización manual. Puedes introducir un precio para la simulación.'};
 if(provider==='google'&&!googleConnected())return {ok:false,why:'Conecta Google Finance en Configuración.'};
 if(provider==='eodhd'&&!Market.getKey())return {ok:false,why:'Conecta EODHD en Configuración.'};
 if(refreshBusy)return {ok:false,why:'Hay otra actualización de cotizaciones en curso.'};
 return {ok:true,why:''};
}
function openSimulator(initial=null){
 const assets=pos();if(!assets.length){toast('No hay posiciones abiertas para simular una venta.',true);return;}
 const start=assets.find(p=>p.ticker===initial)||assets[0],mode=state.mode;
 modal('Simulador de venta',`<p class="modal-sub">Calcula el importe que recibirías y la plusvalía o minusvalía estimada sin registrar una venta ni enviar órdenes al mercado.</p><form id="simForm" autocomplete="off"><label class="sim-asset-label">Valor<select name="ticker">${assets.map(p=>`<option value="${esc(p.ticker)}" ${p.ticker===start.ticker?'selected':''}>${esc(p.name)} · ${esc(p.ticker)}</option>`).join('')}</select></label><div class="sim-quote" id="simQuote" aria-live="polite"></div><div class="sim-quote-actions"><button type="button" class="button ghost small" id="simRefresh">Actualizar cotización</button><button type="button" class="button ghost small" id="simUseQuote">Usar última cotización</button></div><p id="simQuoteStatus" class="market-help" role="status"></p><div class="form-grid sim-fields"><label>Títulos a simular<input type="number" name="qty" min="0.000001" max="1000000000" step="any" required></label><label>Títulos disponibles<button type="button" class="button ghost small" id="simAll">Simular todos</button></label><label id="simPriceLabel">Precio por título<input type="number" name="price" min="0" max="1000000000" step="any" required placeholder="Precio de venta"></label><label>Comisión de venta (€)<input type="number" name="fee" min="0" max="1000000000" step="any" value="0" required></label><label id="simRateField" hidden>Tipo de cambio (EUR por unidad de divisa)<input type="number" name="rate" min="0.000000000001" max="1000000000" step="any" placeholder="EUR por unidad"></label><div id="simRateNote" class="sim-rate-note market-help" hidden></div></div><div id="simOutcome" class="sale-preview" aria-live="polite"></div><div id="simError" class="form-error" role="alert"></div><div class="modal-actions"><button type="button" class="button ghost" data-action="close">Cerrar simulación</button></div></form>`);
 const f=$('#simForm'),fields=f.elements,quoteBox=$('#simQuote'),outcome=$('#simOutcome'),error=$('#simError'),refresh=$('#simRefresh'),use=$('#simUseQuote'),status=$('#simQuoteStatus');
 let current=null,ref=null,dirtyPrice=false,dirtyRate=false,refreshing=false;const attempted=new Set();
 const active=()=>$('#modal').open&&$('#simForm')===f&&state.mode===mode;
 function currentPosition(){return pos().find(p=>p.ticker===fields.ticker.value);}
 function showQuote(){
  const q=ref.quote,can=simulatorCanRefresh(),day=M.dateToday();
  const source=mode==='demo'?'Demostración':q?.source||'Manual';
  quoteBox.innerHTML=`<div><span class="sim-quote-label">Última cotización guardada</span><strong>${ref.price===null?'Sin cotización':localMoney(ref.price,ref.currency,true)}</strong><span class="market-help">${q?esc(source)+' · Fecha: '+date(q.date)+(q.tradeTime?' · Negociación '+esc(marketTime(q.tradeTime)):'')+(q.delay!=null?' · Retraso informado: '+num.format(q.delay)+' min':''):'Introduce un precio de simulación.'}</span>${q?.fetchedAt?'<span class="market-help">Consulta: '+esc(marketTime(q.fetchedAt))+'</span>':''}${q&&q.date<day?'<span class="sim-stale">Cotización de una fecha anterior; no es un precio en directo.</span>':''}${q&&q.source==='Google Finance'&&!q.tradeTime?'<span class="market-help">Hora de mercado no disponible.</span>':''}${ref.currency!=='EUR'?'<span class="market-help">'+(ref.rate===null?'Conversión EUR pendiente.':('Equivalencia estimada: '+unit(ref.price*ref.rate)+(q?.fxDate?' · Cambio de '+date(q.fxDate):'')))+'</span>':''}</div><div class="sim-available"><span class="sim-quote-label">Disponibles</span><strong>${num.format(current.qty)}</strong><span class="market-help">títulos en cartera</span></div>`;
  refresh.disabled=refreshing||!can.ok;refresh.textContent=refreshing?'Consultando…':'Actualizar cotización';use.disabled=refreshing||ref.price===null;
  if(!refreshing&&!can.ok&&!status.textContent)status.textContent=can.why;
 }
 function syncFields(reset=false){
  if(reset){dirtyPrice=false;dirtyRate=false;}
  if(!dirtyPrice)fields.price.value=ref.price??'';
  if(!dirtyRate)fields.rate.value=ref.currency==='EUR'?'':ref.rate??'';
  $('#simPriceLabel').childNodes[0].textContent='Precio por título ('+ref.currency+')';
  $('#simRateField').hidden=$('#simRateNote').hidden=ref.currency==='EUR';
  $('#simRateNote').textContent=ref.currency==='EUR'?'':ref.rate===null?'Sin cambio de mercado disponible. Introduce el cambio estimado EUR por 1 '+ref.currency+' para calcular el resultado en euros.':'Cambio de referencia EUR por 1 '+ref.currency+' (editable). '+(ref.quote?.fxDate?'Fecha: '+date(ref.quote.fxDate)+'. ':'')+'No equivale necesariamente al cambio de liquidación del bróker.';
  fields.qty.max=String(current.qty);$('#simAll').textContent='Usar '+num.format(current.qty)+' títulos';
 }
 function loadAsset(){
  current=currentPosition();if(!current)return;
  ref=BurtsaSimulator.quote(M,current);status.textContent='';fields.qty.value=current.qty;fields.fee.value=0;syncFields(true);showQuote();update();
  const provider=G.provider(),source=provider==='google'?'Google Finance':'EODHD',interval=provider==='google'?G.settings().interval:provider==='eodhd'?Market.readSettings().interval:5;
  if(simulatorCanRefresh().ok&&!attempted.has(current.ticker)&&(ref.quote?.source!==source||!ref.quote?.fetchedAt||Date.now()-Date.parse(ref.quote.fetchedAt)>=Math.max(1,Number(interval)||5)*60000)){attempted.add(current.ticker);refresh.click();}
 }
 function update(){
  error.textContent='';
  if(!active()||!current)return;
  if(fields.qty.value===''||fields.price.value===''||fields.fee.value===''){outcome.innerHTML='<div class="sale-preview-empty">Introduce títulos, precio y comisión para calcular la simulación.</div>';return;}
  try{
   const r=BurtsaSimulator.calculate(M,data(),current.ticker,{qty:Number(fields.qty.value),price:Number(fields.price.value),currency:ref.currency,rate:fields.rate.value===''?null:Number(fields.rate.value),fee:Number(fields.fee.value)});
   const tile=(label,value,extra='',cls='')=>`<div class="${cls}"><span>${label}</span><strong class="${cls==='sale-outcome'?r.gain===null?'unknown':resultClass(r.gain):''}">${value}</strong>${extra?'<small>'+extra+'</small>':''}</div>`;
   outcome.innerHTML=`<div class="sale-preview-grid sim-result-grid">${tile('Importe bruto'+(r.currency==='EUR'?'':' ('+r.currency+')'),localMoney(r.grossLocal,r.currency),r.currency==='EUR'?'':r.gross===null?'Equivalencia EUR pendiente':money(r.gross)+' en EUR')}${tile('Importe neto estimado (EUR)',money(r.net),'Comisión de venta: '+money(r.fee))}${tile('Coste de adquisición FIFO',money(r.cost),'Incluye las comisiones de compra')}${tile('Plusvalía / minusvalía estimada',signed(r.gain),r.pct===null?'Sin valoración EUR':percent(r.pct),'sale-outcome')}</div>${r.gain===null?'<p class="market-help">Falta el cambio a euros. La cotización local y el importe bruto en su divisa siguen disponibles.</p>':''}${r.net!==null&&r.net<0?'<p class="notice warning">La comisión supera el importe bruto simulado.</p>':''}<p class="market-help">Quedarían ${num.format(r.remaining)} títulos. ${r.breakEven===null?'':'Precio de equilibrio estimado, con comisión: '+localMoney(r.breakEven,r.currency,true)+'. '}Resultado antes de impuestos. La cotización y el cambio pueden variar respecto a la ejecución real.</p><details class="fifo-detail"><summary>Ver lotes FIFO de la simulación</summary>${allocationTable(r)}</details>`;
  }catch(e){outcome.innerHTML='';error.textContent=e.message;}
 }
 fields.ticker.onchange=loadAsset;fields.price.oninput=()=>{dirtyPrice=true;update();};fields.rate.oninput=()=>{dirtyRate=true;update();};fields.qty.oninput=fields.fee.oninput=update;
 $('#simAll').onclick=()=>{fields.qty.value=current.qty;update();};
 use.onclick=()=>{if(ref.price===null)return;syncFields(true);showQuote();update();};
 refresh.onclick=async()=>{
  if(refreshing||!simulatorCanRefresh().ok)return;
  const ticker=current.ticker,before=JSON.stringify(ref.quote),oldCurrency=ref.currency;
  attempted.add(ticker);refreshing=true;fields.ticker.disabled=true;status.textContent='Consultando el proveedor configurado…';showQuote();
  try{
   await refreshMarket(ticker,false);
   if(!active())return;
   const p=currentPosition();if(!p){status.textContent='La posición ha cambiado. Cierra y vuelve a abrir la simulación.';return;}
   current=p;ref=BurtsaSimulator.quote(M,p);
   // A change of denomination must not reinterpret a typed price or rate.
   if(ref.currency!==oldCurrency){dirtyPrice=false;dirtyRate=false;}
   syncFields();
   status.textContent=JSON.stringify(ref.quote)!==before?'Cotización recibida'+(dirtyPrice?' · se mantiene tu precio de simulación editable.':'.'):('No se ha guardado una cotización nueva; se conserva el precio anterior. '+(marketErrors[ticker]||marketRunMessage||''));
   update();
  }catch(e){if(active())status.textContent='No se pudo actualizar la cotización. '+String(e.message||'');}
  finally{if(active()){refreshing=false;fields.ticker.disabled=false;showQuote();}}
 };
 f.onsubmit=e=>{e.preventDefault();update();};loadAsset();
}
function simulatorAction(a,id){if(a==='simulateSale'){openSimulator(id);return true;}return false;}
