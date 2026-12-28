/* Asistente guiado para crear los Apps Script de BURTSA.
   Automatiza todo lo que Google permite sin credenciales: genera la clave
   localmente, copia el código completo y verifica la URL antes de guardar.
   El único paso manual es autorizar y desplegar en la cuenta de Google del
   usuario, porque Google exige que lo haga el dueño de la cuenta. */
(function(root){
'use strict';
const KINDS={
 quotes:{title:'Cotizaciones (Google Finance)',other:'copias de Drive',openUrl:'https://sheets.google.com/create',openLabel:'Abrir una hoja nueva de Google',scriptName:'el proyecto de cotizaciones',tokenName:'BURTSA_TOKEN',setupFn:'configurarBurtsa',authWhat:'el acceso a hojas de cálculo'},
 backup:{title:'Copias de seguridad (Drive V3)',other:'cotizaciones',openUrl:'https://script.google.com/home/projects/create',openLabel:'Abrir un proyecto nuevo de Apps Script',scriptName:'el proyecto de copias',tokenName:'BURTSA_BACKUP_TOKEN',setupFn:'configurarCopiasBurtsa',authWhat:'el acceso a Google Drive'}
};
function validateEndpoint(input,kind,otherEndpoint=''){
 const raw=String(input||'').trim();
 if(!raw)return {ok:false,error:'Pega la URL de la aplicación web que te dio Google al desplegar.'};
 let u;try{u=new URL(raw);}catch{return {ok:false,error:'Eso no parece una URL. Copia la URL completa que termina en /exec.'};}
 if(u.hostname==='docs.google.com'||u.hostname==='sheets.google.com')return {ok:false,error:'Esa es la URL de la hoja de cálculo, no la de la aplicación web. En Apps Script: Implementar → Nueva implementación → Aplicación web, y copia la URL que termina en /exec.'};
 if(u.hostname!=='script.google.com')return {ok:false,error:'La URL debe ser de script.google.com. Copia la URL de la aplicación web que termina en /exec.'};
 if(/\/dev$/.test(u.pathname))return {ok:false,error:'Esa URL termina en /dev (pruebas). Necesitas la de la implementación publicada, que termina en /exec.'};
 if(!/\/macros\/s\/[A-Za-z0-9_-]{10,250}\/exec$/.test(u.pathname))return {ok:false,error:'La URL no tiene la forma de una aplicación web de Apps Script (…/macros/s/…/exec). Revisa que copiaste la URL de la implementación, no la del editor.'};
 const endpoint='https://script.google.com'+u.pathname;
 if(otherEndpoint&&endpoint===otherEndpoint)return {ok:false,error:'Esa URL es la del script de '+KINDS[kind].other+'. Cada conexión necesita su propio proyecto: usa la URL de '+KINDS[kind].scriptName+'.'};
 return {ok:true,endpoint};
}
function stepsFor(kind){
 const k=KINDS[kind];
 const first=kind==='quotes'
  ?'Crea una hoja de cálculo nueva, solo para cotizaciones, sin datos personales. Dentro de la hoja abre Extensiones → Apps Script.'
  :'Se abrirá un proyecto nuevo de Apps Script, independiente del de cotizaciones.';
 return [
  {id:'open',title:'Abrir Google',body:first+' BURTSA no guarda tus credenciales de Google: todo esto ocurre en tu cuenta.',action:{label:k.openLabel,url:k.openUrl}},
  {id:'code',title:'Pegar el código',body:'BURTSA ya ha generado tu clave privada en este dispositivo y la ha metido dentro del código. Pulsa «Copiar código», pégalo en Código.gs sustituyendo lo que haya, y guarda (Ctrl+S). La clave no sale de tu equipo salvo dentro de tu propio script.'},
  {id:'auth',title:'Autorizar (paso manual)',body:'En Apps Script selecciona la función '+k.setupFn+' y pulsa Ejecutar. Google te pedirá autorizar '+k.authWhat+': este paso solo puede hacerlo el dueño de la cuenta, por eso es manual. Si Google avisa de aplicación no verificada, entra en «Configuración avanzada» y continúa: es tu propio script.'},
  {id:'deploy',title:'Desplegar como aplicación web',body:'En Apps Script: Implementar → Nueva implementación → Aplicación web. Ejecutar como: Yo. Acceso: Cualquiera. Pulsa Implementar y copia la URL que termina en /exec. Aunque el acceso sea «Cualquiera», el script exige tu clave privada en cada petición.'},
  {id:'verify',title:'Pegar la URL y verificar',body:'Pega aquí la URL /exec. BURTSA comprobará que responde y que es el script correcto antes de guardar la conexión cifrada en este dispositivo. Si algo falla, no se guarda nada.'}
 ];
}
const tokenOK=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s.trim());
// Reconnecting an existing script: a key typed by the user wins, then the
// saved key if it survived disconnecting, then the freshly generated one
// (only valid if the wizard code was pasted into a new script).
function resolveToken(input,saved,generated){
 const typed=String(input||'').trim();
 if(typed)return tokenOK(typed)?{ok:true,token:typed,source:'typed'}:{ok:false,error:'La clave de tu script debe tener 64 caracteres hexadecimales. Cópiala de la constante BURTSA_TOKEN o BURTSA_BACKUP_TOKEN de tu código, sin comillas.'};
 if(tokenOK(saved||''))return {ok:true,token:saved.trim(),source:'saved'};
 return {ok:true,token:generated,source:'generated'};
}
function verifyError(e,kind){
 const msg=String(e?.message||'La URL no ha respondido.'),code=String(e?.code||'');
 const auth=code==='GOOGLE_AUTH'||code==='AUTH'||/acceso denegado|clave privada no coincide|clave no coincide|rechazó la consulta|rechazó la petición/i.test(msg);
 if(auth)return 'La clave no coincide con la de tu script ya creado, así que lo ha rechazado. No se ha guardado nada y no hace falta redesplegar: escribe abajo la clave actual de tu script (la constante '+(kind==='backup'?'BURTSA_BACKUP_TOKEN':'BURTSA_TOKEN')+' de tu código) y pulsa «Verificar y guardar» otra vez. Solo si acabas de pegar el código de este asistente en un proyecto nuevo, revisa que lo pegaste en el proyecto correcto.';
 return msg+' No se ha guardado nada. Revisa que desplegaste como aplicación web con acceso «Cualquiera» y que pegaste el código de este asistente en el proyecto correcto.';
}
root.BurtsaSetupWizard={KINDS,validateEndpoint,stepsFor,resolveToken,verifyError};
if(typeof module!=='undefined'&&module.exports)module.exports=root.BurtsaSetupWizard;
})(globalThis);

/* ---- Interfaz del asistente (solo navegador) ---- */
let wizState=null;
function wizExisting(kind){
 if(kind==='quotes'){const s=G.settings();return {endpoint:s.endpoint,token:G.token()};}
 const s=B.settings();return {endpoint:s.endpoint,token:B.token()};
}
function wizOtherEndpoint(kind){return kind==='quotes'?B.settings().endpoint:G.settings().endpoint;}
function setupWizardCard(){
 const q=!!G.settings().endpoint,b=!!B.settings().endpoint;
 return `<div class="panel panel-pad settings-card"><h2>Asistente de conexión con Google</h2><p>Crea los dos Apps Script de BURTSA paso a paso: BURTSA genera la clave, copia el código y verifica la URL; tú solo autorizas y despliegas en tu cuenta de Google, que es lo único que Google no deja automatizar.</p><div class="market-actions">${btn(q?'Revisar cotizaciones con el asistente':'Crear cotizaciones con el asistente','wizStart','primary','data-id="quotes"')}${btn(b?'Revisar copias con el asistente':'Crear copias con el asistente','wizStart','primary','data-id="backup"')}</div><p class="market-help">Cotizaciones: ${q?'configuradas':'sin configurar'} · Copias de Drive: ${b?'configuradas':'sin configurar'}. Si ya tienes una conexión, el asistente conserva tu clave y tu URL actuales; no tendrás que actualizar tu Apps Script.</p></div>`;
}
function wizOpen(kind){
 const ex=wizExisting(kind);
 wizState={kind,step:0,savedToken:G.tokenOK(ex.token)?ex.token:'',generatedToken:G.newToken(),token:G.tokenOK(ex.token)?ex.token:'',existing:!!ex.endpoint,existingScript:false,endpoint:ex.endpoint||'',error:'',busy:false,copied:false};
 if(!wizState.token)wizState.token=wizState.generatedToken;
 wizRender();
}
function wizCode(){return wizState.kind==='quotes'?G.script(wizState.token):B.script(wizState.token);}
function wizRender(){
 const w=wizState,k=BurtsaSetupWizard.KINDS[w.kind],steps=BurtsaSetupWizard.stepsFor(w.kind),s=steps[w.step],last=w.step===steps.length-1;
 let extra='';
 if(s.id==='code')extra=`<div class="market-actions"><button type="button" class="button primary" data-action="wizCopy">Copiar código completo</button></div><textarea id="wizCodeText" class="google-copy" rows="6" readonly hidden aria-label="Código de Apps Script"></textarea>${w.copied?'<p class="market-help">Código copiado. Pégalo en Código.gs y guarda con Ctrl+S.</p>':''}`;
 if(s.id==='verify')extra=`<form id="wizForm"><div class="form-grid"><label class="full">URL de la aplicación web<input name="endpoint" type="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(w.endpoint)}" required></label><label class="full">Clave actual de tu script (solo si ya tenías uno creado)<input name="existingToken" type="password" autocomplete="off" placeholder="${w.savedToken?'Déjala vacía para usar la clave guardada en este dispositivo':'Pega la clave de tu script; déjala vacía si pegaste el código de este asistente'}"></label>${w.kind==='backup'?'<label class="full check-label"><input name="consent" type="checkbox" required> Autorizo reemplazar automáticamente la copia única en mi Drive con mi cartera personal mientras BURTSA esté abierto y consultar las copias cuando solicite restaurarlas.</label>':''}<label class="full check-label"><input name="remember" type="checkbox" checked> ${esc(globalThis.Secrets?Secrets.rememberLabel():'Recordar la clave en este dispositivo')}</label></div><div class="form-error" role="alert">${esc(w.error)}</div><div class="modal-actions"><button type="button" class="button ghost" data-action="wizBack" ${w.busy?'disabled':''}>Atrás</button><button type="submit" class="button primary" ${w.busy?'disabled':''}>${w.busy?'Comprobando…':'Verificar y guardar'}</button></div></form>`;
 modal('Asistente: '+k.title,`<p class="modal-sub">Paso ${w.step+1} de ${steps.length} · <b>${esc(s.title)}</b></p><div class="wiz-progress" aria-hidden="true">${steps.map((x,i)=>`<span class="${i<=w.step?'on':''}"></span>`).join('')}</div><p>${esc(s.body)}</p>${w.existing&&w.step===0?'<div class="notice">Ya tienes esta conexión configurada. El asistente conserva tu clave y tu URL: úsalo solo para revisar o rehacer el despliegue, sin cambiar el código de tu script si ya funciona.</div>':''}${s.action?`<div class="market-actions"><a class="button primary" href="${esc(s.action.url)}" target="_blank" rel="noopener noreferrer">${esc(s.action.label)}</a>${w.step===0?'<button type="button" class="button ghost" data-action="wizExisting">Ya tengo un script creado, usar mi clave actual</button>':''}</div>`:''}${extra}${last?'':`<div class="form-error" role="alert">${esc(w.error)}</div><div class="modal-actions"><button type="button" class="button ghost" data-action="close">Cerrar</button>${w.step?'<button type="button" class="button ghost" data-action="wizBack">Atrás</button>':''}<button type="button" class="button primary" data-action="wizNext">Ya lo he hecho, siguiente</button></div>`}`);
 const f=$('#wizForm');if(f)f.onsubmit=e=>{e.preventDefault();wizVerify(f);};
}
async function wizVerify(f){
 const w=wizState;if(w.busy)return;
 const fd=new FormData(f),v=BurtsaSetupWizard.validateEndpoint(fd.get('endpoint'),w.kind,wizOtherEndpoint(w.kind));
 if(!v.ok){w.error=v.error;wizRender();return;}
 if(w.kind==='backup'&&!fd.has('consent')){w.error='Marca la autorización para activar las copias automáticas.';wizRender();return;}
 const rt=BurtsaSetupWizard.resolveToken(fd.get('existingToken'),w.savedToken,w.generatedToken);
 if(!rt.ok){w.error=rt.error;wizRender();return;}
 w.token=rt.token;w.endpoint=v.endpoint;w.error='';w.busy=true;wizRender();
 try{
  if(w.kind==='quotes'){
   const s=G.settings();
   const r=await G.fetchQuotes(['BME:BBVA'],{endpoint:v.endpoint,token:w.token});
   G.saveToken(w.token,fd.has('remember'));
   G.save({endpoint:v.endpoint,interval:s.interval,auto:s.auto,remember:fd.has('remember'),lastAttempt:0,lastSuccess:s.lastSuccess||0,authRejected:false});
   G.select('google');googleDraftToken='';googleLastTest='Conexión correcta verificada con el asistente.';
   w.busy=false;closeModal();render();toast('Cotizaciones conectadas y verificadas.');
  }else{
   const result=await B.call({endpoint:v.endpoint,token:w.token},'test');
   if(result.version!==3)throw Error('Ese script responde, pero no es la versión V3 de copias. Vuelve al paso del código, pega el código V3 en el proyecto de copias y actualiza la implementación (Implementar → Gestionar implementaciones → Nueva versión).');
   const prior=B.settings(),same=prior.endpoint===v.endpoint&&prior.folderId===result.folderId;
   B.saveConnection({endpoint:v.endpoint,folderId:result.folderId,enabled:true,remember:fd.has('remember'),enabledAt:same&&prior.enabledAt?prior.enabledAt:new Date().toISOString(),last:same?prior.last:'',lastFile:same?prior.lastFile:'',knownCreatedAt:same?prior.knownCreatedAt||'':'',knownDigest:same?prior.knownDigest||'':'',dismissedCreatedAt:same?prior.dismissedCreatedAt||'':''},w.token);
   backupEpoch++;driveProof=configuredDrive();backupDraft='';backupDriveError='';backupLastTry=0;w.busy=false;closeModal();setDrivePhase('protecting');
   await backupInit();const remote=await backupCheckRemote(driveProof,true);
   if(remote){setDrivePhase('ready');toast('Drive verificado. Hay una copia más reciente de otro dispositivo.');driveGoReal();if(B.settings().dismissedCreatedAt<remote.createdAt)backupConflictModal();}
   else{
    await backupObserve(!same||B.settings().lastFile!==B.LATEST||!!backupRows.at(-1)&&backupRows.at(-1).createdAt<B.settings().enabledAt,true,false);await backupPump(true);
    if(backupConflictInfo){setDrivePhase('ready');driveGoReal();}
    else if(sameDrive(driveProof)&&!backupPending(B.settings()).length&&!backupCaptureError){setDrivePhase('ready');toast('Copias de Drive conectadas y verificadas.');driveGoReal();}else setDrivePhase('locked');
   }
   render();
  }
 }catch(e){
  w.busy=false;
  w.error=BurtsaSetupWizard.verifyError(e,w.kind);
  if($('#modal')?.open)wizRender();
 }
}
function setupWizardAction(a,id){
 switch(a){
  case 'wizStart':wizOpen(id==='backup'?'backup':'quotes');return true;
  case 'wizExisting':if(wizState){wizState.existingScript=true;wizState.step=BurtsaSetupWizard.stepsFor(wizState.kind).length-1;wizState.error='';wizRender();}return true;
  case 'wizNext':if(wizState){wizState.step=Math.min(wizState.step+1,BurtsaSetupWizard.stepsFor(wizState.kind).length-1);wizState.error='';wizRender();}return true;
  case 'wizBack':if(wizState){wizState.step=Math.max(wizState.step-1,0);wizState.error='';wizRender();}return true;
  case 'wizCopy':{
   if(!wizState)return true;const el=$('#wizCodeText');if(el){el.value=wizCode();el.hidden=false;el.select();}
   (navigator.clipboard?.writeText(wizCode())||Promise.reject()).then(()=>{wizState.copied=true;wizRender();toast('Código copiado. Pégalo en Código.gs.');}).catch(()=>{try{document.execCommand('copy');wizState.copied=true;wizRender();}catch{toast('Pulsa Ctrl+C para copiar el código seleccionado.');}});
   return true;}
  default:return false;
 }
}
