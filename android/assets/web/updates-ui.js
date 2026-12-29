/* Separate update notice: no network requests contain portfolio data or private keys.
   Desktop downloads the official Windows installer inside the app, verifies
   its SHA-256 and opens it automatically (the portable stays a plain
   download); Android downloads the APK through the native bridge and opens
   the system installer from inside the app, so the user never has to browse
   GitHub or double-click a downloaded file to update. Windows and Android
   may still ask for confirmation: that confirmation is the system's. */
(function(){
'use strict';
const U=window.BurtsaUpdates, $=id=>document.getElementById(id);
const N=window.BurtsaNative||null;
const ANDROID=!!(N&&N.platform==='android'&&typeof N.installUpdate==='function');
const DESKTOP_INSTALL=!!(!ANDROID&&N&&typeof N.installUpdate==='function');
const PLATFORM=ANDROID?'android':'desktop';
const CURRENT=ANDROID?(typeof N.versionName==='function'&&N.versionName()?'v'+N.versionName():U.CURRENT_ANDROID):U.CURRENT;
const HOUR=3600000, PREF='burtsa.'+PLATFORM+'.updates.beta', SNOOZE='burtsa.'+PLATFORM+'.updates.snooze';
const get=k=>{try{return localStorage.getItem(k);}catch{return null;}};
const set=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
let includeBeta=get(PREF)!=='false', busy=false, latest=null, attempted=false, error='', message='', prepare=null, lastAttempt=0, installing=false, needsPermission=false;
function snoozed(){try{const x=JSON.parse(get(SNOOZE)||'null');return x?.tag===latest?.tag&&x.until>Date.now();}catch{return false;}}
function node(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
function link(text,url){const a=node('a',text,'button ghost');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function download(text,asset){
 const a=link(text,asset.url);a.className='button primary';
 a.addEventListener('click',e=>{
  // Do not allow alternate direct download from the update dialog without the safety step.
  try{U.prepareDownload(prepare);message='Copia local verificada. Cuando termine la descarga, cierra BURTSA desde Configuración e instala o sustituye el ejecutable. Las copias en Drive conservan su propio estado.';error='';}
  catch(err){e.preventDefault();message='';error=err.message||'No se pudo crear una copia previa.';}
  $('updateMessage').textContent=error||message;$('updateMessage').className=error?'notice warning':'notice';
 });
 // Prevent context-menu, drag and middle-click bypass; official release link remains independent.
 a.addEventListener('contextmenu',e=>e.preventDefault());a.addEventListener('auxclick',e=>e.preventDefault());a.draggable=false;
 return a;
}
async function installAndroid(){
 if(installing||!latest?.apk)return;
 try{U.prepareDownload(prepare);}
 catch(err){message='';error=err.message||'No se pudo crear una copia previa.';render();return;}
 installing=true;needsPermission=false;error='';message='Copia local verificada. Descargando la actualización dentro de BURTSA…';render();
 try{
  const result=await N.installUpdate(latest.apk.url,latest.apk.name,latest.apk.digest||'');
  if(result==='needs-permission'){
   needsPermission=true;
   message='Actualización descargada y verificada. Android necesita que permitas a BURTSA instalar aplicaciones: pulsa «Permitir instalar desde BURTSA», activa «Permitir desde esta fuente» y vuelve aquí para pulsar «Instalar actualización».';
  }else{
   message='Actualización descargada y verificada. Android te pedirá confirmar la instalación; tus datos se conservan al instalar encima.';
  }
 }catch(err){message='';error=err?.message||'No se pudo descargar la actualización. Comprueba Internet e inténtalo de nuevo.';}
 finally{installing=false;render();}
}
async function installDesktop(){
 if(installing||!latest?.installer)return;
 try{U.prepareDownload(prepare);}
 catch(err){message='';error=err.message||'No se pudo crear una copia previa.';render();return;}
 installing=true;error='';message='Copia local verificada. Descargando el instalador oficial dentro de BURTSA…';render();
 try{
  await N.installUpdate(latest.installer.url,latest.installer.name,latest.installer.digest||'');
  message='Instalador descargado, verificado y abierto automáticamente. Sigue el asistente de instalación; Windows puede pedirte confirmación (SmartScreen o control de cuentas de usuario) y, si el instalador te pide cerrar BURTSA, ciérrala y continúa. Tus datos se conservan.';
 }catch(err){message='';error=err?.message||'No se pudo descargar la actualización. Comprueba Internet e inténtalo de nuevo.';}
 finally{installing=false;render();}
}
function desktopActions(){
 const actions=node('div','','update-actions');
 if(latest.installer&&DESKTOP_INSTALL){
  const install=node('button',installing?'Descargando…':'Descargar e instalar actualización','button primary');
  install.type='button';install.disabled=installing;
  install.addEventListener('click',installDesktop);
  actions.append(install);
 }else if(latest.installer)actions.append(download('Descargar instalador',latest.installer));
 if(latest.portable)actions.append(download('Descargar portable',latest.portable));
 return actions;
}
function androidActions(){
 const actions=node('div','','update-actions');
 const install=node('button',installing?'Descargando…':needsPermission?'Instalar actualización':'Descargar e instalar actualización','button primary');
 install.type='button';install.disabled=installing;
 install.addEventListener('click',installAndroid);
 actions.append(install);
 if(needsPermission&&typeof N.openInstallSettings==='function'){
  const settings=node('button','Permitir instalar desde BURTSA','button ghost');
  settings.type='button';
  settings.addEventListener('click',()=>{try{N.openInstallSettings();}catch{}});
  actions.append(settings);
 }
 return actions;
}
function render(){
 const b=$('updateBanner');b.hidden=!latest||snoozed();$('updateBannerText').textContent=latest?'BURTSA '+latest.number+(latest.prerelease?' (beta)':'')+' disponible.':'';
 $('updateInstalled').textContent=CURRENT.slice(1);
 $('updateBeta').checked=includeBeta;$('updateBeta').disabled=busy||installing;
 $('updateCheck').disabled=busy||installing;$('updateCheck').textContent=busy?'Buscando…':'Buscar actualizaciones';
 $('updateStatus').textContent=busy?'Consultando las Releases públicas de GitHub…':latest?'Nueva versión: '+latest.tag.slice(1)+(latest.prerelease?' · Beta':'')+(latest.published?' · '+new Date(latest.published).toLocaleDateString('es-ES'):''):error?'No se ha podido comprobar si hay una actualización.':attempted?(ANDROID?'No se encontraron versiones de Android más recientes en las últimas 30 Releases.':'No se encontraron versiones de escritorio más recientes en las últimas 30 Releases.'):'Comprobación automática al iniciar y cada hora mientras BURTSA esté abierto.';
 $('updateMessage').textContent=error||message;$('updateMessage').className=error?'notice warning':message?'notice':'';
 const details=$('updateDetails');details.replaceChildren();
 if(!latest)return;
 if(latest.notes){details.append(node('h3','Novedades'));const notes=node('div',latest.notes,'update-notes');details.append(notes);}
 if(ANDROID){
  details.append(node('p','Antes de descargar se guardará y comprobará una copia local de la cartera. La APK se descarga dentro de BURTSA y Android te pedirá confirmar la instalación; tus datos se conservan.','muted'),androidActions());
  if(latest.apk?.digest)details.append(node('p',latest.apk.name+' · SHA-256: '+latest.apk.digest,'update-digest muted'));
 }else{
  details.append(node('p',DESKTOP_INSTALL?'Antes de descargar se guardará y comprobará una copia local de la cartera. BURTSA descargará el instalador oficial, verificará su huella SHA-256 y lo abrirá automáticamente, sin que tengas que buscar el archivo descargado. Windows puede pedirte confirmación (SmartScreen o control de cuentas de usuario) y el instalador puede pedirte cerrar BURTSA.':'Antes de descargar se guardará y comprobará una copia local de la cartera.','muted'),desktopActions());
  for(const a of [latest.installer,latest.portable])if(a?.digest)details.append(node('p',a.name+' · SHA-256: '+a.digest,'update-digest muted'));
 }
 const references=node('div','','update-actions');references.append(link('Ver Release en GitHub',latest.url));if(latest.sums)references.append(link('Descargar SHA-256',latest.sums.url));details.append(references);
 details.append(node('p',ANDROID?'La APK no está publicada en Google Play: Android puede avisar de que procede de fuera de la tienda. Verifica el origen y la huella SHA-256 antes de instalarla.':'Los ejecutables beta no están firmados. Verifica el origen y la huella SHA-256 antes de ejecutarlos.','muted'));
}
async function check(){if(busy)return;busy=true;lastAttempt=Date.now();error='';message='';needsPermission=false;render();const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),45000);
 try{latest=await U.check(window.fetch.bind(window),includeBeta,controller.signal,PLATFORM,CURRENT);attempted=true;}
 catch(e){error=e.name==='AbortError'?'La consulta a GitHub ha superado el tiempo de espera.':e.message||'No se pudo consultar GitHub.';}
 finally{clearTimeout(timeout);busy=false;render();}
}
function open(){render();if(!$('updateDialog').open)$('updateDialog').showModal();if(!attempted&&!busy)check();}
function start(options){
 prepare=options.prepare;
 $('updateOpen').onclick=open;$('updateBannerOpen').onclick=open;
 $('updateClose').onclick=()=>$('updateDialog').close();
 $('updateCheck').onclick=check;
 $('updateBeta').onchange=e=>{includeBeta=e.target.checked;set(PREF,String(includeBeta));if(!includeBeta&&latest?.prerelease)latest=null;attempted=false;check();};
 $('updateLater').onclick=()=>{if(latest)set(SNOOZE,JSON.stringify({tag:latest.tag,until:Date.now()+24*HOUR}));render();};
 render();
 // Query each launch (public endpoint, no credentials) and once per hour in an open session.
 setTimeout(check,4500);setInterval(()=>{if(Date.now()-lastAttempt>=HOUR-1000)check();},HOUR);
}
window.BurtsaUpdateUI={start,open};
})();
