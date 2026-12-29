/* Historical distributions, independently of the selected quote provider. */
const DIV_PREF='burtsa.dividend.settings.v27';
let divBusy=false,divMessage='',divSyncEpoch=0;
function dividendSettings(){
 try{const x=JSON.parse(localStorage.getItem(DIV_PREF)||'{}');return {auto:x.auto!==false,attempts:x.attempts&&typeof x.attempts==='object'&&!Array.isArray(x.attempts)?x.attempts:{},last:typeof x.last==='string'?x.last:''};}catch{return {auto:true,attempts:{},last:''};}
}
function saveDividendSettings(s){try{localStorage.setItem(DIV_PREF,JSON.stringify(s));}catch{}}
function dividendSymbol(asset,portfolio=data()){
 const link=portfolio.marketLinks?.[asset.ticker];if(link&&link.type===asset.type&&(!asset.isin||!link.isin||asset.isin===link.isin))return link.ticker;
 const explicit=portfolio.googleLinks?.[asset.ticker]||Catalog.exact(asset)?.googleSymbol;
 if(explicit){const [market,code]=explicit.split(':'),suffix={BME:'MC',NYSE:'US',NASDAQ:'US',NYSEARCA:'US',NYSEAMERICAN:'US',BATS:'US',ETR:'XETRA',FRA:'F',EPA:'PA',AMS:'AS',LON:'LSE',BIT:'MI',ELI:'LS',EBR:'BR',SWX:'SW',TSE:'TO',TYO:'TSE',HEL:'HE',CPH:'CO',STO:'ST',OSL:'OL',ASX:'AU',HKG:'HK',VIE:'VI'}[market];if(suffix&&M.validTicker(code+'.'+suffix))return code+'.'+suffix;}
 return Market.inferred(asset)?.ticker||null;
}
function dividendTargets(portfolio=data()){
 const assets=new Map();for(const p of portfolio.purchases)if(!assets.has(p.ticker)||(!assets.get(p.ticker).isin&&p.isin))assets.set(p.ticker,p);
 const utc=new Date().toISOString().slice(0,10),today=[M.dateToday(),utc].sort()[0],cutoff=new Date(Date.parse(today+'T00:00:00Z')-365*86400000).toISOString().slice(0,10);
 return [...assets.values()].map(asset=>{const first=portfolio.purchases.filter(p=>p.ticker===asset.ticker).map(p=>p.date).sort()[0],symbol=dividendSymbol(asset,portfolio);return {asset,symbol,from:[first,cutoff].sort().at(-1),to:today};}).filter(x=>x.from<=x.to&&(M.dividendShares(portfolio,x.asset.ticker,cutoff)>0||portfolio.purchases.some(p=>p.ticker===x.asset.ticker&&p.date>=cutoff)));
}
function divAutoCard(){
 const key=Market.getKey(),s=dividendSettings(),used=Market.usage().count,budget=Market.readSettings().budget,real=state.mode==='real';
 return `<div class="panel panel-pad dividend-auto"><div class="market-heading"><div><h2>Detección automática</h2><p class="market-help">EODHD · pagos históricos con fecha de pago conocida. No se incluyen dividendos futuros.</p></div><span class="connection-label ${key?'connected':''}">${key?'Clave configurada':'Sin conectar'}</span></div><div class="dividend-auto-actions">${btn(key?'Configurar dividendos':'Conectar dividendos','dividendConnect','ghost')}${btn(divBusy?'Buscando dividendos…':'Actualizar dividendos','dividendSync','primary',divBusy||!real||!key?'disabled':'')}</div><p class="market-help"> ${real?(s.auto?'Consulta diaria mientras BURTSA está abierto.':'Actualización automática desactivada.'): 'La demostración no realiza consultas reales.'} ${used} de ${budget} consultas del límite diario compartido. Histórico de hasta un año con esta configuración.</p><div id="divSyncStatus" role="status" class="div-sync-status">${esc(divMessage||(s.last?'Última consulta: '+marketTime(s.last):'Sin consultas todavía.'))}</div><p class="market-help">Los importes detectados son brutos orientativos. Solo los pagos que confirmes con tu bróker entran en los totales y el informe anual. Si hay desdoblamientos, scrip dividends u operaciones societarias, revisa el número de títulos.</p></div>`;
}
function openDividendConnection(){
 const s=dividendSettings(),key=Market.getKey(),market=Market.readSettings();
 modal('Conectar dividendos',`<p class="modal-sub">Crea una clave personal gratuita en <a href="https://eodhd.com/pricing" target="_blank" rel="noopener noreferrer">EODHD</a> (20 consultas diarias y hasta un año de datos en el plan gratuito). No cambia la fuente de cotizaciones actual ni requiere modificar Apps Script.</p><form id="divConnectForm"><div class="form-grid"><label class="full">Clave API de EODHD <input type="password" name="key" maxlength="160" autocomplete="off" placeholder="${key?'Clave configurada · deja vacío para conservarla':'Pega la clave obtenida en EODHD'}"></label><label class="full check-label"><input type="checkbox" name="auto" ${s.auto?'checked':''}> Buscar dividendos una vez al día mientras BURTSA está abierto</label><label class="full check-label"><input type="checkbox" name="remember" ${market.remember?'checked':''}> ${esc(globalThis.Secrets?Secrets.rememberLabel():'Recordar la clave en este dispositivo')}</label></div><p class="market-help">Solo se envían el símbolo, intervalo de fechas y clave a EODHD. Los títulos, importes y datos del bróker se calculan y guardan localmente. La clave es compartida con la conexión EODHD de cotizaciones y no se incluye en copias.</p><div id="formError" class="form-error" role="alert"></div><div class="modal-actions"><button type="button" class="button ghost" data-action="close">Cancelar</button><button type="submit" class="button primary">Guardar y consultar</button></div></form>`);
 const f=$('#divConnectForm');f.onsubmit=e=>{e.preventDefault();const fd=new FormData(f),prior=Market.getKey(),k=String(fd.get('key')||'').trim()||prior;if(!/^[A-Za-z0-9._-]{3,160}$/.test(k)){err('Introduce una clave API válida.');return;}
  // Explicitly preserve the current provider in cases where provider() inferred its default from key presence.
  G.select(G.provider());Market.saveKey(k,fd.has('remember'));if(Market.getKey()!==k){err('El navegador no ha permitido guardar la clave.');return;}
  Market.saveSettings({...Market.readSettings(),remember:fd.has('remember')});saveDividendSettings({...s,auto:fd.has('auto'),attempts:k===prior?s.attempts:{}});divSyncEpoch++;closeModal();render();if(state.mode==='real')syncDividends(false);else toast('Conexión guardada. Abre tu cartera personal para consultar los dividendos.');
 };
}
function setDivMessage(message){divMessage=message;const el=$('#divSyncStatus');if(el)el.textContent=message;}
async function syncDividends(automatic=false){
 if(divBusy||state.mode!=='real'||!Market.getKey()||!storeOk||!driveGuard(true,automatic))return;
 const s=dividendSettings(),day=M.dateToday(),key=Market.getKey(),epoch=divSyncEpoch;
 if(automatic&&!s.auto)return;
 const targets=dividendTargets(),unlinked=targets.filter(t=>!t.symbol).length;
 const linked=targets.filter(t=>t.symbol&&(!automatic||s.attempts[t.asset.ticker+'|'+t.symbol]!==day));
 // Prefer assets least recently attempted so portfolios larger than the daily quota make progress.
 linked.sort((a,b)=>String(s.attempts[a.asset.ticker+'|'+a.symbol]||'').localeCompare(String(s.attempts[b.asset.ticker+'|'+b.symbol]||''))||a.asset.ticker.localeCompare(b.asset.ticker));
 const available=Math.max(0,Market.readSettings().budget-Market.usage().count);
 if(!linked.length||!available){if(!automatic)setDivMessage(!targets.length?'Registra primero tus compras.':!available?'Límite diario de consultas alcanzado.':unlinked?'No hay símbolos bursátiles identificados. Vincula el valor desde Mi cartera (Ver → Vincular).':'No hay valores por consultar.');return;}
 const batch=linked.slice(0,available),received=[],errors=[];let queried=0,skipped=0,authFailed=false,fxMissing=0;
 divBusy=true;setDivMessage('Consultando dividendos…');if(view==='dividends')renderDividends();
 const still=()=>state.mode==='real'&&Market.getKey()===key&&epoch===divSyncEpoch&&storeOk&&driveWritable();
 try{
  for(const t of batch){
   if(!still()||Market.usage().count>=Market.readSettings().budget)break;
   setDivMessage('Consultando '+t.asset.name+' ('+(queried+1)+'/'+batch.length+')…');
   s.attempts[t.asset.ticker+'|'+t.symbol]=day;s.last=new Date().toISOString();saveDividendSettings(s);queried++;
   try{
    const result=await Market.dividends(t.symbol,t.from,t.to);skipped+=Number.isInteger(result.skipped)?result.skipped:0;if(!still())break;
    for(const raw of result.events){
     try{
      let event=M.validateDividendEvent({...raw,ticker:t.asset.ticker,symbol:t.symbol});
      if(!M.dividendShares(data(),event.ticker,event.exDate))continue;
      const previous=data().dividendEvents?.find(e=>e.id===event.id);
      if(previous?.ignored||data().dividends.some(d=>d.eventId===event.id||(d.ticker===event.ticker&&d.date===event.paymentDate)))continue;
      if(event.currency!=='EUR'){
       if(previous?.rate){event={...event,rate:previous.rate,rateDate:previous.rateDate,rateSource:previous.rateSource};}
       else try{const rate=await Market.dividendFx(event.currency,event.paymentDate);event=M.validateDividendEvent({...event,rate:rate.rate,rateDate:rate.date,rateSource:rate.source});}catch{fxMissing++;}
      }
      received.push(event);
     }catch{skipped++;}
     if(!still())break;
    }
   }catch(e){errors.push(t.asset.name+': '+e.message);if(/clave API no es válida|no permite esta consulta|límite de consultas|límite diario/i.test(e.message)){authFailed=true;break;}}
  }
  if(!still())return;
  const next=clone(),events=new Map((next.dividendEvents||[]).map(e=>[e.id,e])),before=new Set(M.detectedDividends(next).map(e=>e.id));let changed=false;
  for(const e of received){const asset=next.purchases.find(p=>p.ticker===e.ticker);if(!asset||dividendSymbol(asset,next)!==e.symbol)continue;
   const old=events.get(e.id);if(old?.ignored)continue;
   const revised={...e,ignored:false};if(JSON.stringify(old)!==JSON.stringify(revised)){events.set(e.id,revised);changed=true;}
  }
  next.dividendEvents=[...events.values()];const added=M.detectedDividends(next).filter(e=>!before.has(e.id)).length;
  const remaining=Math.max(0,linked.length-queried);
  let message=`${added} nuevos dividendos detectados · ${queried-errors.length} de ${queried} valores consultados.`;
  if(skipped)message+=' '+skipped+' registros incompletos o ambiguos omitidos.';
  if(fxMissing)message+=' '+fxMissing+' sin cambio EUR; se conserva el importe original.';
  if(unlinked)message+=' '+unlinked+' activos sin mercado identificado.';
  if(remaining)message+=' '+remaining+' valores sin consultar.';
  if(errors.length)message+=' '+errors.slice(0,3).join(' · ');
  if(authFailed){s.auto=false;saveDividendSettings(s);message+=' Actualización automática pausada. Revisa la conexión y reactívala.';}
  setDivMessage(message);if(changed){state.real=M.normalize(next);if(!persist()){message='Cambios solo en memoria. '+loadError;setDivMessage(message);}render();}if(!automatic||added)toast(message,!!errors.length||!storeOk);
 }catch(e){setDivMessage(e.message||'No se pudieron actualizar los dividendos.');if(!automatic)toast(divMessage,true);}
 finally{divBusy=false;if(view==='dividends')renderDividends();}
}
function tickDividends(){
 if(state.mode==='real'&&driveWritable()&&Market.getKey()&&!divBusy&&!refreshBusy&&!document.hidden&&!$('#modal')?.open&&!$('#confirmDialog')?.open&&dividendSettings().auto&&Market.usage().count<Market.readSettings().budget)syncDividends(true);
}
function ignoreDividend(id){
 const candidate=M.detectedDividends(data()).find(e=>e.id===id);if(!candidate)return;
 confirmation('¿Omitir este dividendo detectado? No se añadirá otra vez automáticamente.',()=>{const next=clone(),row=next.dividendEvents.find(e=>e.id===id);if(row){row.ignored=true;commit(next,'Dividendo omitido.');}});
}
function restoreIgnoredDividends(){const next=clone();for(const e of next.dividendEvents||[])e.ignored=false;commit(next,'Dividendos omitidos recuperados.');}
function dividendAutoAction(a,id){
 switch(a){case'dividendConnect':openDividendConnection();return true;case'dividendSync':syncDividends();return true;case'confirmDividend':openDividend(null,id);return true;case'ignoreDividend':ignoreDividend(id);return true;case'restoreDividends':restoreIgnoredDividends();return true;default:return false;}
}
