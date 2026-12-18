/* Multicurrency operations. Rate direction is always EUR per one foreign unit. */
const fxChoices=[['EUR','Euro'],['USD','Dólar estadounidense'],['GBP','Libra esterlina'],['GBX','Penique británico'],['HKD','Dólar de Hong Kong'],['CNY','Yuan chino'],['JPY','Yen japonés'],['CHF','Franco suizo'],['CAD','Dólar canadiense'],['AUD','Dólar australiano'],['NZD','Dólar neozelandés'],['SEK','Corona sueca'],['NOK','Corona noruega'],['DKK','Corona danesa'],['SGD','Dólar de Singapur'],['KRW','Won surcoreano'],['INR','Rupia india'],['BRL','Real brasileño'],['MXN','Peso mexicano'],['PLN','Esloti polaco'],['CZK','Corona checa'],['HUF','Forinto húngaro'],['TRY','Lira turca'],['ZAR','Rand sudafricano'],['ILS','Séquel israelí'],['TWD','Dólar taiwanés'],['IDR','Rupia indonesia'],['THB','Baht tailandés'],['MYR','Ringgit malasio'],['PHP','Peso filipino'],['RON','Leu rumano'],['ISK','Corona islandesa']];
function currencyOptions(selected){const v=M.fxCurrency(selected)||'EUR',choices=fxChoices.some(x=>x[0]===v)?fxChoices:[...fxChoices,[v,v]];return choices.map(([code,label])=>`<option value="${esc(code)}" ${v===code?'selected':''}>${esc(code)} · ${esc(label)}</option>`).join('');}
// New purchases use the actual euro settlement, not a quoted exchange rate.
function buyCurrencyField(currency){return `<label class="full">Divisa de la operación<select name="currency">${currencyOptions(currency)}</select></label>`;}
function buySettlementField(currency,prior){const foreign=M.fxCurrency(currency)!=='EUR';return `<label data-buy-settlement ${foreign?'':'hidden'}>Importe total pagado (€)<span class="field-help">Cargo del bróker, con comisiones incluidas.</span><input type="number" name="settlement" min="0.000001" max="1000000000000" step="any" value="${esc(prior?.fx?M.cost(prior):'')}" placeholder="Ej. 1.150,00" ${foreign?'required':'disabled'}></label>`;}
function connectBuySettlement(form,prior,update){
 const e=n=>form.elements.namedItem(n),currency=e('currency'),amount=e('price'),total=e('settlement'),qty=e('qty'),fee=e('fee'),day=e('date');
 const panel=form.querySelector('[data-buy-settlement]'),amountLabel=form.querySelector('[data-fx-amount-label]'),feeLabel=form.querySelector('[data-buy-fee-caption]'),feeHelp=form.querySelector('[data-buy-fee-help]');
 function show(){
  const c=currency.value,foreign=c!=='EUR';
  panel.hidden=!foreign;total.required=foreign;total.disabled=!foreign;
  amountLabel.textContent='Precio unitario ('+c+')';feeLabel.textContent=foreign?'Comisión incluida en el total (€)':'Comisión de compra (€)';
  feeHelp.textContent=foreign?'No se volverá a sumar al cargo total.':'';
 }
 function read(){return M.purchaseAmountFromTotal(Number(qty.value),Number(amount.value),currency.value,Number(total.value),Number(fee.value),day.value,prior);}
 function setCurrency(c){c=M.fxCurrency(c);if(!/^[A-Z]{3}$/.test(c)||currency.value===c)return;if(![...currency.options].some(o=>o.value===c)){const option=document.createElement('option');option.value=c;option.textContent=c;currency.append(option);}currency.value=c;show();update();}
 currency.addEventListener('change',()=>{show();update();});form.addEventListener('input',update);form.addEventListener('change',update);show();
 return {read,setCurrency};
}
function fxFields(currency,prior){const v=M.fxCurrency(currency)||'EUR';return `<label class="full">Divisa de la operación<select name="currency">${currencyOptions(v)}</select></label><div class="full fx-fields" data-fx-panel ${v==='EUR'?'hidden':''}><label>Tipo de cambio <span class="field-help" data-fx-direction>EUR por 1 ${esc(v)}</span><input type="number" step="any" min="0.000000000001" max="1000000" name="fxRate" placeholder="Ej. 0,92" value="${esc(prior?.rate??'')}"></label><button type="button" class="button ghost small" data-fx-lookup>Consultar cambio</button><div class="fx-info" data-fx-info role="status">Usa el cambio efectivo de tu bróker. La consulta ofrece una referencia diaria, no necesariamente el cambio aplicado a tu operación.</div></div>`;}
function fxAmountField(label,name,val,opts){return `<label><span data-fx-amount-label>${esc(label)}</span><input name="${name}" value="${esc(val)}" ${opts}></label>`;}
function connectFxForm(form,amountName,caption,prior,update){
 const e=n=>form.elements.namedItem(n),currency=e('currency'),rate=e('fxRate'),day=e('date'),amount=e(amountName),panel=form.querySelector('[data-fx-panel]'),direction=form.querySelector('[data-fx-direction]'),label=form.querySelector('[data-fx-amount-label]'),status=form.querySelector('[data-fx-info]'),lookup=form.querySelector('[data-fx-lookup]');
 let seq=0,info=prior?{source:prior.source,rateDate:prior.rateDate,provider:prior.provider,rate:prior.rate}:null;
 const manual='Introduce el cambio efectivo de tu bróker (EUR por 1 unidad de divisa) o consulta un tipo de referencia diario.';
 const show=()=>{const c=currency.value;panel.hidden=c==='EUR';rate.disabled=c==='EUR';rate.required=c!=='EUR';label.textContent=caption+' ('+c+')';direction.textContent='EUR por 1 '+c;};
 function describe(){status.textContent=info?.source==='reference'?`Referencia ${info.provider||'diaria'} · fecha ${date(info.rateDate)}. Comprueba el cambio efectivo del bróker.`:info?'Cambio introducido manualmente.':manual;}
 function reset(){seq++;info=null;rate.value='';lookup.disabled=false;describe();}
 async function getReference(){
  const c=currency.value,d=day.value;if(c==='EUR')return;if(!M.validDate(d)){status.textContent='Selecciona primero una fecha válida de operación.';return;}
  const req=++seq;lookup.disabled=true;status.textContent='Consultando el tipo de cambio de referencia…';
  try{const r=await fetch('/api/market/fx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({currency:c,date:d}),cache:'no-store',signal:AbortSignal.timeout(18000)}),x=await r.json();if(req!==seq||!form.isConnected)return;if(!r.ok||!Number.isFinite(x.rate)||x.rate<=0||!M.validDate(x.date)||x.date>d)throw Error(x.error||'No hay un cambio fiable.');rate.value=String(x.rate);info={source:'reference',rateDate:x.date,provider:x.source||'Referencia diaria',rate:x.rate};describe();update();}
  catch(err){if(req===seq&&form.isConnected)status.textContent='No hay un cambio automático disponible. Introduce el cambio de tu bróker.';}
  finally{if(req===seq)lookup.disabled=false;}
 }
 function changeCurrency(auto=true){reset();show();update();if(auto&&currency.value!=='EUR')getReference();}
 currency.addEventListener('change',()=>changeCurrency());day.addEventListener('change',()=>{if(currency.value!=='EUR'){reset();update();getReference();}});rate.addEventListener('input',()=>{seq++;lookup.disabled=false;info=rate.value?{source:'manual',rateDate:day.value,rate:Number(rate.value)}:null;describe();});
 lookup.addEventListener('click',getReference);
 form.addEventListener('input',update);show();describe();
 function setCurrency(c){c=M.fxCurrency(c);if(!/^[A-Z]{3}$/.test(c)||currency.value===c)return;if(![...currency.options].some(o=>o.value===c)){const option=document.createElement('option');option.value=c;option.textContent=c;currency.append(option);}currency.value=c;changeCurrency();}
 function read(){return M.operationAmount(Number(amount.value),currency.value,currency.value==='EUR'?1:Number(rate.value),day.value,info||{source:'manual'});}
 // A new foreign operation can query immediately; stored trades never change their rate automatically.
 if(!prior&&currency.value!=='EUR')getReference();
 return {read,setCurrency};
}
function operationNative(fx){return fx?`<span class="position-cost">${unitFmt.format(fx.amount)} ${esc(fx.currency)} · cambio ${unitFmt.format(fx.rate)} EUR/${esc(fx.currency)}</span>`:'';}
function fxBreakdownPanel(b){return b?`<div class="fx-breakdown"><h3>Desglose de la rentabilidad</h3><div class="fx-breakdown-grid"><div><span>Variación del precio</span><strong class="${resultClass(b.priceEffect)}">${signed(b.priceEffect)}</strong></div><div><span>Efecto divisa</span><strong class="${resultClass(b.fxEffect)}">${signed(b.fxEffect)}</strong></div><div><span>Comisiones</span><strong>${signed(b.fees)}</strong></div></div><p class="market-help">Importes en euros: precio al cambio de compra; efecto divisa al precio de valoración o venta. Puede existir una diferencia de un céntimo por redondeo.</p></div>`:'';}
function fxOperationHint(fx){return fx?`<p class="market-help">Importe original: ${unitFmt.format(fx.amount)} ${esc(fx.currency)} · ${unitFmt.format(fx.rate)} EUR por unidad · cambio ${fx.source==='reference'?esc(fx.provider||'de referencia'):'manual'} (${date(fx.rateDate)}).</p>`:'';}
