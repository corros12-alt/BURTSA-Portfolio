/* Separate update notice: no network requests contain portfolio data or private keys. */
(function(){
'use strict';
const U=window.BurtsaUpdates, $=id=>document.getElementById(id);
const HOUR=3600000, PREF='burtsa.desktop.updates.beta', SNOOZE='burtsa.desktop.updates.snooze';
const get=k=>{try{return localStorage.getItem(k);}catch{return null;}};
const set=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
let includeBeta=get(PREF)!=='false', busy=false, latest=null, attempted=false, error='', message='', prepare=null, lastAttempt=0;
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
function render(){
 const b=$('updateBanner');b.hidden=!latest||snoozed();$('updateBannerText').textContent=latest?'BURTSA '+latest.number+(latest.prerelease?' (beta)':'')+' disponible.':'';
 $('updateInstalled').textContent=U.CURRENT.slice(1);
 $('updateBeta').checked=includeBeta;$('updateBeta').disabled=busy;
 $('updateCheck').disabled=busy;$('updateCheck').textContent=busy?'Buscando…':'Buscar actualizaciones';
 $('updateStatus').textContent=busy?'Consultando las Releases públicas de GitHub…':latest?'Nueva versión: '+latest.tag.slice(1)+(latest.prerelease?' · Beta':'')+(latest.published?' · '+new Date(latest.published).toLocaleDateString('es-ES'):''):error?'No se ha podido comprobar si hay una actualización.':attempted?'No se encontraron versiones de escritorio más recientes en las últimas 30 Releases.':'Comprobación automática al iniciar y cada hora mientras BURTSA esté abierto.';
 $('updateMessage').textContent=error||message;$('updateMessage').className=error?'notice warning':message?'notice':'';
 const details=$('updateDetails');details.replaceChildren();
 if(!latest)return;
 if(latest.notes){details.append(node('h3','Novedades'));const notes=node('div',latest.notes,'update-notes');details.append(notes);}
 const actions=node('div','','update-actions');for(const [label,a] of [['Descargar instalador',latest.installer],['Descargar portable',latest.portable]])if(a)actions.append(download(label,a));
 details.append(node('p','Antes de descargar se guardará y comprobará una copia local de la cartera. El programa no instalará ejecutables automáticamente.','muted'),actions);
 for(const a of [latest.installer,latest.portable])if(a?.digest)details.append(node('p',a.name+' · SHA-256: '+a.digest,'update-digest muted'));
 const references=node('div','','update-actions');references.append(link('Ver Release en GitHub',latest.url));if(latest.sums)references.append(link('Descargar SHA-256',latest.sums.url));details.append(references);
 details.append(node('p','Los ejecutables beta no están firmados. Verifica el origen y la huella SHA-256 antes de ejecutarlos.','muted'));
}
async function check(){if(busy)return;busy=true;lastAttempt=Date.now();error='';message='';render();const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),45000);
 try{latest=await U.check(window.fetch.bind(window),includeBeta,controller.signal);attempted=true;}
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
