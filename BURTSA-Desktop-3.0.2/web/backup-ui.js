/* The local safety journal is independent of the primary localStorage ledger.
   A verified personal Drive connection is required before editing a real portfolio. */
const B=BurtsaBackup;
let backupRows=[],backupReady=null,backupQueue=Promise.resolve(),backupLocalError='',backupDriveError='',backupSyncing=false,backupChecking=false,backupDraft='',backupLastTry=0,backupEpoch=0;
let snapshotRows=[],historyReady=null,historyQueue=Promise.resolve(),historyDailyDay='';
const backupTime=v=>new Date(v).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'medium'});
const backupSort=(a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id);
// A saved URL/key is not proof of connectivity. The authorization is valid only for this
// running session and only for the exact verified URL, key, and Drive folder.
let backupConflict=false;
// Cross-device conflict: a Drive snapshot newer than the last one this device
// saved/imported. While unresolved, automatic saving pauses (local data and
// its local copies stay intact) instead of overwriting the other device.
let backupConflictInfo=null,backupConflictPrompted='',backupRemoteCheckAt=0,backupRemoteCheckKey='';
const backupCountsText=d=>`${d.purchases.length} compras, ${d.sales.length} ventas y ${d.dividends.length} dividendos`;
function backupRememberKnown(meta){try{B.saveSettings(B.withKnown(B.settings(),meta));}catch{backupLocalError='No se pudo guardar el registro de la última copia conocida.';}}
async function backupFetchRemote(c){
 const list=await B.call(c,'list',{cursor:''});
 const row=list.copies.find(f=>f.name===B.LATEST);
 if(!row)return null;
 const s=B.settings();
 if(!B.remoteSuspicious(s,row.createdAt)){
  if(!s.knownCreatedAt)backupRememberKnown({createdAt:row.createdAt,digest:''});
  return null;
 }
 if(backupConflictInfo&&backupConflictInfo.createdAt===row.createdAt)return backupConflictInfo;
 const x=await B.call(c,'read',row),snap=await B.verifySnapshot(M,x.body,x.digest,row.name);
 if(snap.createdAt!==row.createdAt)throw Error('La copia de Drive cambió mientras se comprobaba. Se reintentará.');
 const newest=backupRows.at(-1);
 if((s.knownDigest&&snap.digest===s.knownDigest)||(newest&&newest.id===snap.digest)){backupRememberKnown(snap);return null;}
 return {fileId:row.fileId,createdAt:snap.createdAt,digest:snap.digest,data:snap.data};
}
async function backupCheckRemote(c,force=false){
 const s=B.settings(),key=s.knownCreatedAt+'|'+s.knownDigest;
 if(!force&&backupRemoteCheckKey===key&&Date.now()-backupRemoteCheckAt<30000)return backupConflictInfo;
 const remote=await backupFetchRemote(c);
 backupRemoteCheckAt=Date.now();backupRemoteCheckKey=B.settings().knownCreatedAt+'|'+B.settings().knownDigest;
 backupConflictInfo=remote;backupConflict=!!remote;
 return remote;
}
function backupConflictModal(){
 const info=backupConflictInfo;if(!info)return;
 backupConflictPrompted=info.createdAt;
 modal('Copia más reciente en Drive',`<p class="modal-sub">Otro dispositivo guardó una copia más reciente en Drive el ${esc(backupTime(info.createdAt))}: ${esc(backupCountsText(info.data))}. Tu cartera local tiene ${esc(backupCountsText(state.real))}.</p>
 <div class="notice warning">El guardado automático está en pausa para no sobrescribir esa copia. Tus datos locales y su copia local se conservan; puedes seguir trabajando y decidir después.</div>
 <div class="modal-actions"><button type="button" class="button ghost" data-action="backupConflictLater">Decidir más tarde</button><button type="button" class="button danger" data-action="backupConflictOverwrite">Sobrescribir con mi copia local</button><button type="button" class="button primary" data-action="backupConflictImport">Importar la copia de Drive</button></div>`);
}
async function backupResolveConflict(choice){
 const info=backupConflictInfo;if(!info)return;
 if(choice==='later'){
  try{B.saveSettings({...B.settings(),dismissedCreatedAt:info.createdAt});}catch{}
  closeModal();backupRefreshCard();toast('Guardado en pausa: la copia de Drive se conserva. Resuélvelo cuando quieras desde el aviso de Drive.');return;
 }
 if(choice==='import'){closeModal();await applyRestore(info.data,{createdAt:info.createdAt,digest:info.digest,fromLatest:true},'before-import');return;}
 if(choice==='overwrite'){
  closeModal();
  confirmation(`¿Sobrescribir la copia de Drive del ${backupTime(info.createdAt)} (${backupCountsText(info.data)}) con tu cartera local (${backupCountsText(state.real)})? Antes se guardará esa copia de Drive en el historial local de este dispositivo, por si necesitas recuperarla.`,async()=>{
   try{await snapshotHistory('before-conflict-overwrite',info.data);}
   catch{toast('No se pudo guardar la copia de Drive en el historial local, así que no se ha sobrescrito nada. Importa esa copia o descarga un JSON antes de reintentarlo.',true);return;}
   backupRememberKnown(info);backupConflictInfo=null;backupConflict=false;backupConflictPrompted='';backupRemoteCheckAt=0;
   await backupObserve(true,true,false);await backupPump(true);backupRefreshCard();
  });
 }
}
let driveProof=null,drivePhase='locked',driveCheckTask=null,driveCheckAt=0,driveStartRequested=false,backupCaptureCount=0,backupDrainTask=null;
const personalMutations=new Set(['add','edit','editPurchases','delete','sell','editSale','deleteSale','quote','bulkQuote','removeQuote','marketLink','marketSelect','marketRefresh','marketRefreshOne','manualFX','googleLink','addDividend','editDividend','deleteDividend','confirmDividend','ignoreDividend','restoreDividends','dividendSync','import','importOps','resetReal','addAlert','editAlert','pauseAlert','rearmAlert','deleteAlert','addWatch','editWatch','watchQuote','addSplit','editSplit','deleteSplit']);
function configuredDrive(){const s=B.settings(),token=B.token();return s.enabled&&s.enabledAt&&B.endpointOK(s.endpoint)&&B.folderOK(s.folderId)&&B.tokenOK(token)?{endpoint:s.endpoint,folderId:s.folderId,token,enabledAt:s.enabledAt}:null;}
function sameDrive(a,b=configuredDrive()){return !!a&&!!b&&a.endpoint===b.endpoint&&a.folderId===b.folderId&&a.token===b.token&&a.enabledAt===b.enabledAt;}
function driveWritable(){return (typeof navigator==='undefined'||navigator.onLine!==false)&&drivePhase==='ready'&&sameDrive(driveProof);}
function driveAllowsAction(a){return state.mode!=='real'||!personalMutations.has(a)||driveWritable();}
function driveGuard(personal=false,quiet=false){if(!personal&&state.mode!=='real'||driveWritable())return true;if(!quiet)toast('Conecta y verifica Google Drive para modificar tu cartera personal. Tus datos actuales se conservan.',true);return false;}
function setDrivePhase(phase){drivePhase=phase;backupRefreshCard();}
function renderDriveGate(){
 const el=$('#driveGate');if(!el)return;const s=B.settings(),configured=!!configuredDrive(),ready=driveWritable(),pending=backupPending(s),working=backupSyncing||backupCaptureCount>0,real=state.mode==='real';
 const keyMissing=!!s.endpoint&&!B.tokenOK(B.token());
 let title,detail,actions='';
 if(ready&&backupConflictInfo){title='Copia más reciente en Drive: guardado en pausa';detail='Otro dispositivo guardó el '+marketTime(backupConflictInfo.createdAt)+' ('+backupCountsText(backupConflictInfo.data)+'). Tu cartera local se conserva; elige importar esa copia o sobrescribirla.';actions=btn('Resolver conflicto','backupConflictResolve','primary small');}
 else if(ready){title=working||pending.length?'Guardando copia de seguridad…':'Google Drive conectado';detail=working||pending.length?'Tus cambios se conservan localmente hasta que Drive confirme el archivo.':s.last?'Última copia confirmada: '+marketTime(s.last):'La primera operación generará una copia automáticamente.';if(!real)actions=btn('Abrir mi cartera personal','real','small primary');}
 else if(drivePhase==='checking'||drivePhase==='protecting'){title=drivePhase==='checking'?'Comprobando Google Drive…':'Protegiendo tu cartera…';detail='La cartera personal permanece en solo lectura hasta verificar la conexión y las copias pendientes.';}
 else{title=real?'Cartera personal en solo lectura':'Conecta Google Drive para comenzar';detail=keyMissing?'Introduce la clave privada de tu proyecto de copias para reactivar la conexión.':configured?((backupDriveError||'Comprueba de nuevo la conexión para habilitar las modificaciones.')+(pending.length?' · '+pending.length+' copias pendientes.':'')):'Es obligatorio conectar tu propia cuenta de Drive para modificar la cartera personal. Los datos existentes no se borran.';actions=btn(configured?'Reintentar conexión':s.endpoint?'Recuperar conexión':'Conectar Google Drive',configured?'backupVerify':'backupStart','primary small');if(configured)actions+=btn('Configurar Drive','backupConnect','ghost small');}
 el.className='drive-gate '+(ready?'drive-gate-ready':drivePhase==='checking'||drivePhase==='protecting'?'drive-gate-checking':'drive-gate-locked');
 for(const b of $$('[data-action],#newBuy')){const blocked=real&&!ready&&(personalMutations.has(b.dataset.action)||b.id==='newBuy');b.classList.toggle('drive-locked-action',blocked);if(blocked)b.setAttribute('aria-disabled','true');else if(b.dataset.driveBlocked==='1')b.removeAttribute('aria-disabled');b.dataset.driveBlocked=blocked?'1':'0';}
 if(!title){el.hidden=true;el.innerHTML='';return;}
 // Kepa: the informational Drive band («Google Drive conectado…») lives on
 // Panel principal only. A conflict or a read-only lock is not informational:
 // it stays visible in every view until resolved.
 const urgent=(ready&&!!backupConflictInfo)||(real&&!ready);
 const onDashboard=typeof view==='undefined'||view==='dashboard';
 if(!onDashboard&&!urgent){el.hidden=true;el.innerHTML='';return;}
 el.hidden=false;
 el.innerHTML=`<div class="drive-gate-copy"><span class="drive-indicator" aria-hidden="true"></span><div><strong>${esc(title)}</strong><p>${esc(detail)}</p></div></div><div class="drive-gate-actions">${actions}</div>`;
}
function driveStart(){driveStartRequested=true;closeModal();openBackupSetup();}
function driveGoReal(){if(driveStartRequested){driveStartRequested=false;if(state.mode!=='real')newMode('real');navigate('portfolio');}}
async function verifyDrive(force=false){
 if(driveCheckTask)return driveCheckTask;const c=configuredDrive();
 if(!c){driveProof=null;setDrivePhase('locked');return false;}
 if(driveWritable()&&!force)return true;
 if(!force&&Date.now()-driveCheckAt<60000)return false;
 driveCheckAt=Date.now();const epoch=backupEpoch;setDrivePhase('checking');
 driveCheckTask=(async()=>{try{
  const result=await B.call(c,'test');if(epoch!==backupEpoch||!sameDrive(c))return false;
  if(result.version!==3)throw Error('Actualiza el código de copias V3 en Configuración → Configurar Google Drive. Tu carpeta y clave actuales se conservan.');
  if(result.folderId!==c.folderId)throw Error('La carpeta de Drive ha cambiado. Configura la conexión de nuevo.');
  driveProof=c;backupDriveError='';setDrivePhase('protecting');
  await backupInit();
  // Before capturing or uploading anything, see whether another device saved
  // a newer snapshot. If so, pause and offer to import it instead of
  // overwriting it with this device's older data.
  const remote=await backupCheckRemote(c,true);if(epoch!==backupEpoch||!sameDrive(c))return false;
  if(remote){
   setDrivePhase('ready');driveGoReal();
   if(B.settings().dismissedCreatedAt<remote.createdAt&&backupConflictPrompted!==remote.createdAt)backupConflictModal();
   return true;
  }
  // Capture an existing personal ledger before enabling its editing, even if currently in demo.
  const latest=backupRows.at(-1),needsNew=B.settings().lastFile!==B.LATEST||!!latest&&latest.createdAt<c.enabledAt;
  await backupObserve(needsNew,true,false);if(epoch!==backupEpoch||!sameDrive(c))return false;
  await backupPump(true);if(epoch!==backupEpoch||!sameDrive(c))return false;
  if(backupConflictInfo){setDrivePhase('ready');driveGoReal();return true;}
  if(backupPending(B.settings()).length||backupCaptureError){setDrivePhase('locked');return false;}
  setDrivePhase('ready');driveGoReal();return true;
 }catch(e){if(epoch===backupEpoch){backupDriveError=e.message||'No se pudo comprobar Drive.';driveProof=null;setDrivePhase('locked');}return false;}
 finally{driveCheckTask=null;}})();return driveCheckTask;
}
let backupCaptureError=false,backupLastCaptureMs=0;
function backupInit(){
 historyInit();
 if(!backupReady)backupReady=B.load().then(rows=>{backupRows=rows.filter(x=>x&&typeof x.body==='string'&&typeof x.id==='string'&&typeof x.ledger==='string'&&typeof x.createdAt==='string').sort(backupSort);}).catch(()=>{backupLocalError='El historial local no está disponible. Conserva una copia en Drive o descarga el JSON.';}).finally(backupRefreshCard);
 return backupReady;
}
function backupRefreshCard(){const el=$('#backupCard');if(el)el.outerHTML=backupCard();renderDriveGate();}
// Local snapshot history with rotation: one daily snapshot at most plus one
// before important changes, keeping the newest B.HISTORY_LIMIT on this
// device only. It never touches Drive and normal operations create none.
function historyInit(){
 if(!historyReady)historyReady=B.loadHistory().then(rows=>{snapshotRows=rows.filter(x=>x&&typeof x.body==='string'&&typeof x.id==='string'&&typeof x.ledger==='string'&&typeof x.createdAt==='string'&&B.HISTORY_REASONS[x.reason]).sort(B.historySort);}).catch(()=>{backupLocalError='El historial local de instantáneas no está disponible en este dispositivo.';}).finally(backupRefreshCard);
 return historyReady;
}
function snapshotHistory(reason,data=state.real){
 if(!ledgerTrusted||!B.eligible(data))return Promise.resolve(null);
 historyQueue=historyQueue.catch(()=>{}).then(async()=>{
  await historyInit();
  backupLastCaptureMs=Math.max(Date.now(),backupLastCaptureMs+1);
  const prepared=B.prepare(M,data,M.dateToday(),new Date(backupLastCaptureMs).toISOString());
  const r=await B.historyRecord(prepared,reason);
  if(!B.shouldSnapshotHistory(snapshotRows,r,reason))return null;
  await B.putHistory(r);
  snapshotRows.push(r);snapshotRows.sort(B.historySort);
  const old=B.pruneHistory(snapshotRows);
  if(old.length){await B.removeHistory(old);snapshotRows=snapshotRows.filter(x=>!old.includes(x.id));}
  backupRefreshCard();return r;
 }).catch(()=>{throw Error('No se pudo guardar la instantánea en el historial local.');});
 return historyQueue;
}
async function dailyHistorySnapshot(){
 const today=M.dateToday();
 if(historyDailyDay===today||!ledgerTrusted||!B.eligible(state.real))return;
 historyDailyDay=today;
 try{await snapshotHistory('daily');}
 catch{backupLocalError='No se pudo guardar la instantánea diaria en el historial local.';backupRefreshCard();}
}
function backupPending(s){
 // A full latest snapshot subsumes every older pending copy; never re-upload older history.
 const newest=backupRows.at(-1);
 return s.enabled&&s.endpoint&&s.enabledAt&&newest&&newest.createdAt>=s.enabledAt&&B.revealEndpoint(newest.uploaded)!==s.endpoint?[newest]:[];
}
async function compactConfirmed(r){
 // Keep the confirmed copy and anything newer until the newer copy itself is acknowledged.
 const old=backupRows.filter(x=>backupSort(x,r)<0).map(x=>x.id);
 if(!old.length)return;
 try{await B.remove(old);backupRows=backupRows.filter(x=>!old.includes(x.id));}
 catch{backupLocalError='Drive confirmó la copia, pero no se pudo reducir el historial local.';}
}
function backupCard(){
 const s=B.settings(),key=B.token(),configured=!!s.endpoint,connected=driveWritable(),last=backupRows.at(-1),pending=backupPending(s);
 return `<div id="backupCard" class="panel panel-pad settings-card backup-card"><div class="market-heading"><h2>Copias de seguridad automáticas</h2><span class="connection-label ${connected?'connected':''}">${connected?'Drive verificado':configured?'Conexión pendiente':'Conexión obligatoria'}</span></div>
 <p>La misma copia de Drive se reemplaza al modificar tu cartera y una vez al día mientras BURTSA está abierto. Además, este dispositivo guarda un historial local con las últimas ${B.HISTORY_LIMIT} instantáneas: una al día como máximo y otra antes de cambios importantes (restaurar, importar, eliminar una compra o sobrescribir en un conflicto), nunca una por operación. La conexión verificada es obligatoria para modificar la cartera personal.</p>
 <div class="backup-status"><div><span>Última copia local</span><strong>${last?esc(marketTime(last.createdAt)):'Aún no disponible'}</strong></div><div><span>Último guardado en Drive</span><strong>${s.last?esc(marketTime(s.last)):'Sin copias confirmadas'}</strong></div></div>
 <p class="market-help">${snapshotRows.length} ${snapshotRows.length===1?'instantánea':'instantáneas'} en el historial local de este dispositivo (máximo ${B.HISTORY_LIMIT}, con rotación automática) y ${backupRows.length} ${backupRows.length===1?'copia local':'copias locales'} de sincronización.${pending.length?' '+pending.length+' pendientes de Drive.':''} El historial no se sube a Drive ni sobrevive al borrado completo de datos de la aplicación.</p>
 ${globalThis.Secrets?Secrets.noticeHTML(esc):''}${backupConflictInfo?`<div class="notice warning" role="alert">Hay una copia más reciente en Drive (${esc(marketTime(backupConflictInfo.createdAt))}: ${esc(backupCountsText(backupConflictInfo.data))}). El guardado automático está en pausa para no sobrescribirla. <button type="button" class="button primary small" data-action="backupConflictResolve">Resolver conflicto</button></div>`:''}
 ${backupLocalError?'<div class="notice warning">'+esc(backupLocalError)+'</div>':''}${backupDriveError?'<div class="notice warning" role="status">'+esc(backupDriveError)+'</div>':''}
 <div class="market-actions">${btn(configured?'Configurar Google Drive':'Conectar Google Drive','backupConnect','primary')}${configured&&!connected?btn('Comprobar conexión','backupVerify','ghost'):''}${btn(backupSyncing?'Guardando…':'Guardar copia ahora','backupNow','ghost',backupSyncing||state.mode!=='real'?'disabled':'')}${btn('Restaurar copia','backupRestore','primary')}${configured?btn('Conectar otro dispositivo','backupPair','ghost'):''}${btn('Conectar con código','backupPairImport','ghost')}${btn('Historial de copias locales','backupHistory','ghost')}${s.folderId?`<a class="button ghost" href="https://drive.google.com/drive/folders/${esc(s.folderId)}" target="_blank" rel="noopener noreferrer">Abrir carpeta de Drive</a>`:''}</div>
 <p class="market-help">Cada guardado actualiza BURTSA-ULTIMA-COPIA.json. Restaurar copia recupera esa última copia, copias antiguas existentes o un JSON manual. Las copias anteriores a V3 no se eliminan automáticamente. No se guardan claves privadas.</p></div>`;
}
function backupObserve(force=false,includeReal=false,autoPump=true,allowEmpty=false){
 // Never replace a valid backup with an empty ledger after storage loss or a demo.
 if((state.mode!=='real'&&!includeReal)||!ledgerTrusted||(!allowEmpty&&!B.eligible(state.real)))return Promise.resolve();
 let prepared;try{backupLastCaptureMs=Math.max(Date.now(),backupLastCaptureMs+1);prepared=B.prepare(M,state.real,M.dateToday(),new Date(backupLastCaptureMs).toISOString(),allowEmpty);}catch(e){backupCaptureError=true;backupLocalError=e.message;setDrivePhase('locked');return Promise.resolve();}
 backupCaptureCount++;backupRefreshCard();
 backupQueue=backupQueue.catch(()=>{}).then(async()=>{
  await backupInit();const r=await B.record(prepared);if(!B.shouldCapture(backupRows.at(-1),r,force)){backupCaptureError=false;return;}
  if(backupRows.some(x=>x.id===r.id))return;
  try{await B.put(r);backupLocalError='';}catch{backupLocalError='No se ha podido guardar la copia local. Se intentará guardar directamente en Drive.';}
  backupRows.push(r);backupRows.sort(backupSort);backupCaptureError=false;
  if(autoPump)backupPump();
 }).catch(e=>{backupCaptureError=true;backupLocalError=e.message||'No se pudo crear una copia local.';setDrivePhase('locked');}).finally(()=>{backupCaptureCount--;backupRefreshCard();});
 return backupQueue;
}
function backupPump(manual=false){
 if(backupDrainTask)return backupDrainTask;
 const c=configuredDrive();if(!sameDrive(driveProof,c))return Promise.resolve(false);
 // New operations upload immediately; only failed attempts are throttled.
 if(!manual&&backupDriveError&&Date.now()-backupLastTry<60000)return Promise.resolve(false);
 const epoch=backupEpoch;
 backupDrainTask=(async()=>{
  await backupInit();if(epoch!==backupEpoch||!sameDrive(c))return false;
  if(!backupPending(B.settings()).length)return true;
  if(backupConflictInfo){backupRefreshCard();return false;}
  backupSyncing=true;backupRefreshCard();let uploaded=0;
  try{
   // Never overwrite a snapshot another device saved after our last known one.
   let remote;
   try{remote=await backupCheckRemote(c,manual);}
   catch(e){
    // Cannot verify Drive right now: keep the pending local copy and retry
    // later instead of overwriting blindly or blocking local use.
    backupSyncing=false;backupLastTry=Date.now();backupDriveError='No se pudo comprobar la copia de Drive. Tu copia local pendiente se conserva y se reintentará.';
    if(manual)toast(backupDriveError,true);backupRefreshCard();return false;
   }
   if(epoch!==backupEpoch||!sameDrive(c))return false;
   if(remote){backupSyncing=false;backupRefreshCard();if(backupConflictPrompted!==remote.createdAt)backupConflictModal();return false;}
   while(epoch===backupEpoch&&sameDrive(c)){
    const pending=backupPending(B.settings()).sort(backupSort);if(!pending.length)break;
    const r=pending.at(-1);if(r.bytes>B.MAX_BYTES)throw Error('Una copia supera 8 MB. Descárgala desde el historial local; no se puede confirmar en Drive.');
    backupLastTry=Date.now();const result=await B.call(c,'save',r);
    if(epoch!==backupEpoch||!sameDrive(c))return false;
    uploaded++;r.uploaded=B.protectEndpoint(c.endpoint);try{await B.put(r);await compactConfirmed(r);}catch{backupLocalError='Drive confirmó la copia, pero no se pudo actualizar su estado local.';}
    try{B.saveSettings(B.withKnown({...B.settings(),last:new Date().toISOString(),lastFile:result.name},{createdAt:r.createdAt,digest:result.digest||r.id}));backupRemoteCheckAt=Date.now();backupRemoteCheckKey=B.settings().knownCreatedAt+'|'+B.settings().knownDigest;}catch{backupLocalError='Drive confirmó la copia, pero no se pudo guardar su estado local.';}
    backupDriveError='';backupConflict=false;backupRefreshCard();
   }
   if(epoch!==backupEpoch||!sameDrive(c))return false;
   if(!backupCaptureError&&!backupPending(B.settings()).length&&drivePhase!=='checking'&&drivePhase!=='protecting')setDrivePhase('ready');
   if(manual&&uploaded>0)toast('Copia de Drive confirmada.');return true;
  }catch(e){if(epoch===backupEpoch){
    if(e.code==='STALE'){try{const remote=await backupCheckRemote(c,true);if(remote){backupDriveError='';setDrivePhase('ready');backupRefreshCard();if(backupConflictPrompted!==remote.createdAt)backupConflictModal();return false;}}catch{}}
    backupDriveError=e.message||'No se pudo guardar en Drive. Se reintentará.';backupConflict=e.code==='STALE';setDrivePhase('locked');if(manual)toast(backupDriveError,true);}return false;}
  finally{backupSyncing=false;backupRefreshCard();}
 })().finally(()=>{backupDrainTask=null;if(sameDrive(driveProof)&&!backupDriveError&&!backupConflictInfo&&backupPending(B.settings()).length)queueMicrotask(()=>backupPump());});
 return backupDrainTask;
}
async function backupTick(){
 dailyHistorySnapshot();
 if(!driveWritable()){if(configuredDrive())await verifyDrive(false);return;}
 if(backupConflictInfo){
  // While paused, watch for an even newer snapshot to offer it once.
  try{const remote=await backupCheckRemote(driveProof,true);
   if(remote&&B.settings().dismissedCreatedAt<remote.createdAt&&backupConflictPrompted!==remote.createdAt&&!$('#modal')?.open)backupConflictModal();
   else if(!remote)backupPump();
  }catch{/* keep the pause; retry next tick */}
  backupRefreshCard();return;
 }
 if(state.mode==='real'&&ledgerTrusted)await backupObserve();backupPump();
}
function initDriveGate(){
 backupInit();dailyHistorySnapshot();renderDriveGate();if(configuredDrive())verifyDrive(true);else if(state.mode==='real'||!B.settings().endpoint){
  modal('Protege tu cartera con Google Drive',`<p class="modal-sub">Para utilizar la cartera personal, primero debes conectar tu propio Google Drive. BURTSA hará una copia tras cada cambio y otra diaria mientras esté abierto. Sin conexión podrás consultar tus datos guardados o probar la demostración, pero no modificar la cartera personal.</p><div class="notice">Tus datos existentes no se borran. Las copias permanecen en la carpeta privada de tu Drive.</div><div class="modal-actions">${btn(state.mode==='real'?'Consultar sin modificar':'Ver demostración','close','ghost')}${btn('Conectar Google Drive','backupStart','primary')}</div>`);
 }
}
function openBackupSetup(){
 const s=B.settings(),stored=B.token();if(!s.endpoint&&!B.tokenOK(backupDraft))backupDraft=G.newToken();const key=B.tokenOK(stored)?stored:s.endpoint?'':backupDraft;
 const codeButton=`<div class="market-actions"><button type="button" class="button primary small" data-action="backupCode">Copiar código de copias V3</button></div><textarea id="backupScriptText" class="google-copy" rows="8" readonly hidden aria-label="Código de Apps Script"></textarea>`;
 const instructions=s.endpoint?`<p class="modal-sub">Para reconectar, conserva tu URL y la clave de copias existente. Marca la autorización y pulsa Verificar y activar. Para usar una única copia, actualiza el proyecto de copias a V3 una vez. Mantén la misma clave y URL.</p><details class="google-setup" open><summary>Actualizar a V3 · copia única</summary><ol class="backup-steps"><li>Abre <a href="https://script.google.com/home" target="_blank" rel="noopener noreferrer">Apps Script</a> y el proyecto de <b>copias de seguridad</b> (no el de cotizaciones).</li><li>Si falta la clave en el formulario, pega primero la misma clave BURTSA_BACKUP_TOKEN de tu código actual. Copia el código V3, sustituye Código.gs y guarda los cambios.${codeButton}</li><li>En Apps Script: Implementar → Gestionar implementaciones → Editar (lápiz) → Nueva versión → Implementar. Conserva la misma URL /exec y la carpeta existente.</li><li>Vuelve aquí, marca la autorización y pulsa Verificar y activar.</li></ol></details>`:`<p class="modal-sub">Crea una aplicación web independiente para guardar y recuperar archivos en tu Drive. No modifica Google Finance.</p><ol class="backup-steps"><li>Abre <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener noreferrer">un proyecto nuevo de Apps Script</a>.</li><li>Copia este código y pégalo en Código.gs. Guarda los cambios.${codeButton}</li><li>Selecciona <b>configurarCopiasBurtsa</b> y pulsa Ejecutar. Autoriza Google Drive. Se creará la carpeta <b>BURTSA - Copias de seguridad</b>.</li><li>Implementar → Nueva implementación → Aplicación web. Ejecutar como <b>Yo</b>; acceso <b>Cualquiera</b>. El script exige tu clave y solo guarda y recupera copias de BURTSA en la carpeta configurada. Reemplaza siempre un único archivo y no permite borrar las copias antiguas.</li><li>Copia la URL /exec y pégala debajo.</li></ol>`;
 modal(s.endpoint?'Configurar Google Drive':'Conectar Google Drive',`${instructions}<form id="driveBackupForm"><div class="form-grid"><label class="full">URL de Apps Script para copias<input name="endpoint" type="url" required autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(s.endpoint)}"></label><label class="full">Clave privada de las copias<input name="token" type="password" maxlength="64" required autocomplete="off" value="${esc(key)}" placeholder="Copia BURTSA_BACKUP_TOKEN de tu script"></label><label class="full check-label"><input name="remember" type="checkbox" ${s.remember?'checked':''}> ${esc(globalThis.Secrets?Secrets.rememberLabel():'Recordar la clave en este dispositivo')}</label><label class="full check-label"><input name="consent" type="checkbox" required> Autorizo reemplazar automáticamente la copia única en mi Drive con las compras, ventas, dividendos, cotizaciones e histórico de mi cartera personal mientras BURTSA esté abierto y consultar las copias cuando solicite restaurarlas.</label></div><p class="market-help">La copia se envía por HTTPS a tu propia aplicación web de Google. El servidor de BURTSA reenvía el archivo sin guardarlo. Si deseas recuperar una cartera anterior, restaura la copia antes de registrar nuevas operaciones. No se incluyen claves privadas ni la cartera de demostración. Si no recuerdas la clave, tendrás que introducirla al iniciar otra sesión.</p><div id="formError" class="form-error" role="alert"></div><div class="modal-actions"><button type="button" class="button ghost" data-action="close">Cancelar</button>${s.endpoint?'<button type="button" class="button danger" data-action="backupDisconnect">Desconectar</button>':''}<button type="submit" class="button primary">Verificar y activar</button></div></form>`);
 const f=$('#driveBackupForm');
 f.onsubmit=async e=>{e.preventDefault();if(backupChecking)return;const fd=new FormData(f),endpoint=String(fd.get('endpoint')||'').trim(),token=String(fd.get('token')||'').trim();if(!B.endpointOK(endpoint)||!B.tokenOK(token)||!fd.has('consent')){err('Revisa la URL /exec, la clave privada y la autorización.');return;}
  if(endpoint===G.settings().endpoint){err('Usa la URL de la nueva aplicación de copias, no la URL de cotizaciones.');return;}
  backupChecking=true;for(const el of f.elements)el.disabled=true;err('Comprobando conexión con la carpeta de Drive…');
  try{
   const result=await B.call({endpoint,token},'test');if($('#driveBackupForm')!==f||!$('#modal').open)return;
   if(result.version!==3)throw Error('Tu implementación aún utiliza una versión anterior. Copia el código V3 y actualiza la implementación existente.');
   const prior=B.settings(),same=prior.endpoint===endpoint&&prior.folderId===result.folderId;
   // A verification never sends portfolio data; explicit consent enables the first snapshot.
   B.saveConnection({endpoint,folderId:result.folderId,enabled:true,remember:fd.has('remember'),enabledAt:same&&prior.enabledAt?prior.enabledAt:new Date().toISOString(),last:same?prior.last:'',lastFile:same?prior.lastFile:'',knownCreatedAt:same?prior.knownCreatedAt||'':'',knownDigest:same?prior.knownDigest||'':'',dismissedCreatedAt:same?prior.dismissedCreatedAt||'':''},token);
   backupEpoch++;driveProof=configuredDrive();backupDraft='';backupDriveError='';backupLastTry=0;closeModal();setDrivePhase('protecting');
   await backupInit();const remote=await backupCheckRemote(driveProof,true);
   if(remote){setDrivePhase('ready');toast('Drive verificado. Hay una copia más reciente de otro dispositivo.');driveGoReal();if(B.settings().dismissedCreatedAt<remote.createdAt)backupConflictModal();}
   else{
    await backupObserve(!same||B.settings().lastFile!==B.LATEST||!!backupRows.at(-1)&&backupRows.at(-1).createdAt<B.settings().enabledAt,true,false);await backupPump(true);
    if(backupConflictInfo){setDrivePhase('ready');driveGoReal();}
    else if(sameDrive(driveProof)&&!backupPending(B.settings()).length&&!backupCaptureError){setDrivePhase('ready');toast('Drive verificado. Se actualizará siempre la copia única.');driveGoReal();}else setDrivePhase('locked');
   }
  }catch(e){if($('#driveBackupForm')===f)err(e.message||'No se pudo verificar Drive.');}
  finally{backupChecking=false;if($('#driveBackupForm')===f)for(const el of f.elements)el.disabled=false;}
 };
}
function copyBackupCode(){
 const f=$('#driveBackupForm'),el=$('#backupScriptText');if(!f||!el)return;let token=f.elements.token.value.trim();if(!B.tokenOK(token)){if(B.settings().endpoint){err('Introduce la misma clave BURTSA_BACKUP_TOKEN de tu proyecto existente antes de copiar el código.');return;}token=G.newToken();f.elements.token.value=token;backupDraft=token;}
 el.value=B.script(token);el.hidden=false;el.select();(navigator.clipboard?.writeText(el.value)||Promise.reject()).then(()=>toast('Código copiado. Pégalo en el proyecto de copias de Apps Script.')).catch(()=>{try{document.execCommand('copy');toast('Código seleccionado. Puedes usar Ctrl+C.');}catch{toast('Pulsa Ctrl+C para copiar el código.');}});
}
async function openBackupHistory(){
 await historyInit();const rows=[...snapshotRows].reverse();
 modal('Historial de copias locales',`<p class="modal-sub">Instantáneas de tu cartera personal guardadas solo en este dispositivo: una al día como máximo y otra antes de cambios importantes. Se conservan las últimas ${B.HISTORY_LIMIT} y las más viejas se eliminan solas. No se suben a Drive y no contienen claves.</p>${rows.length?`<div class="table-scroll"><table><thead><tr><th class="left">Fecha y hora</th><th class="left">Motivo</th><th>Compras</th><th>Ventas</th><th>Dividendos</th><th>Acciones</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="left">${esc(marketTime(r.createdAt))}</td><td class="left">${esc(B.HISTORY_REASONS[r.reason]||r.reason)}</td><td>${Number(r.counts?.buys)||0}</td><td>${Number(r.counts?.sales)||0}</td><td>${Number(r.counts?.dividends)||0}</td><td><div class="table-btns"><button class="table-btn" data-action="backupHistoryDownload" data-id="${esc(r.id)}">Descargar</button><button class="table-btn" data-action="backupHistoryRestore" data-id="${esc(r.id)}">Restaurar</button><button class="table-btn del" data-action="backupHistoryDelete" data-id="${esc(r.id)}">Eliminar</button></div></td></tr>`).join('')}</tbody></table></div>`:'<div class="notice">Todavía no hay instantáneas de la cartera personal en este dispositivo.</div>'}<div class="modal-actions">${btn('Cerrar','close')}</div>`);
}
async function historySnapshotAction(id,kind){
 const r=snapshotRows.find(x=>x.id===id);if(!r||restoreBusy)return;
 if(kind==='delete'){
  confirmation(`¿Eliminar la instantánea del ${backupTime(r.createdAt)} (${B.HISTORY_REASONS[r.reason]||r.reason}: ${Number(r.counts?.buys)||0} compras, ${Number(r.counts?.sales)||0} ventas y ${Number(r.counts?.dividends)||0} dividendos)? No afecta a tu cartera actual ni a la copia de Drive.`,async()=>{
   try{await B.removeHistory([r.id]);snapshotRows=snapshotRows.filter(x=>x.id!==r.id);backupRefreshCard();toast('Instantánea eliminada del historial local.');openBackupHistory();}
   catch{toast('No se pudo eliminar la instantánea.',true);}
  });return;
 }
 const initialModal=$('#modalBody').innerHTML;
 try{const snap=await B.verifySnapshot(M,r.body,r.digest||r.id);if(kind==='download'){download(B.filename({createdAt:r.createdAt,id:r.digest||r.id}),r.body,'application/json');return;}if($('#modal').open&&$('#modalBody').innerHTML===initialModal)confirmRestore(snap,'before-restore');}
 catch(e){toast(e.message,true);}
}
let restoreSession=null,restoreBusy=false;
function restoreActive(rs){return restoreSession===rs&&$('#modal').open&&!!$('#restorePanel');}
function restoreConnection(){const s=B.settings(),token=B.token();return {...s,token};}
function restorePanel(rs){
 if(!restoreActive(rs))return;
 const drive=rs.tab==='drive',rows=drive?rs.files:[...backupRows].reverse();
 $('#restorePanel').innerHTML=`<div class="market-actions restore-tabs">${btn('Google Drive','backupRestoreDrive',drive?'primary':'ghost')}${btn('Copias locales','backupRestoreLocalList',drive?'ghost':'primary')}${btn('Cargar archivo JSON','backupRestoreFile','ghost')}</div>
 <p class="market-help">${drive?'Elige una copia de tu carpeta de Drive. Se ordenan por fecha las copias cargadas; puedes consultar más si hay otras páginas.':'Última copia local y cambios pendientes de Drive.'}</p>
 ${rs.error?`<div class="notice warning" role="alert">${esc(rs.error)}${rs.upgrade?`<div class="market-actions">${btn('Actualizar conexión de Drive','backupUpgrade','primary')}</div>`:''}</div>`:''}
 ${drive&&rs.loading?'<div class="notice" role="status">Consultando Google Drive…</div>':''}
 ${rows.length?`<div class="table-scroll restore-table"><table><thead><tr><th class="left">Fecha y hora</th>${drive?'<th>Tamaño</th>':'<th>Compras</th><th>Ventas</th><th>Dividendos</th>'}<th>Acción</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="left">${esc(backupTime(drive?(r.createdAt||B.dateFromName(r.name)):r.createdAt))}</td>${drive?`<td>${esc((r.bytes/1024).toLocaleString('es-ES',{maximumFractionDigits:1}))} KB</td>`:`<td>${Number(r.counts?.buys)||0}</td><td>${Number(r.counts?.sales)||0}</td><td>${Number(r.counts?.dividends)||0}</td>`}<td>${btn('Restaurar',drive?'backupRead':'backupRestoreLocal','small ghost',`data-id="${esc(drive?r.fileId:r.id)}" ${rs.loading||restoreBusy?'disabled':''}`)}</td></tr>`).join('')}</tbody></table></div>`:!rs.loading&&!rs.error?'<div class="notice">No hay copias en esta selección.</div>':''}
 ${drive&&rs.cursor?`<div class="market-actions">${btn('Cargar más copias','backupRestoreMore','ghost',rs.loading?'disabled':'')}</div>`:''}
 <p class="market-help">Antes de restaurar, BURTSA conservará una copia del estado actual si existe. Deberás confirmar antes de cambiar la cartera.</p><div class="modal-actions">${btn('Cerrar','close')}</div>`;
}
async function openRestore(tab='drive'){
 await backupInit();const c=restoreConnection();const rs={tab,files:[],cursor:'',loading:false,error:'',upgrade:false,connection:c,epoch:backupEpoch};restoreSession=rs;
 closeModal();modal('Restaurar copia de seguridad','<div id="restorePanel"></div>');
 if(tab==='drive'&&(!c.endpoint||!B.tokenOK(c.token))){rs.error=c.endpoint?'Introduce la clave de tu conexión en Configurar Google Drive. También puedes restaurar un archivo descargado.':'Conecta Google Drive para consultar sus copias; también puedes cargar un archivo JSON.';rs.upgrade=true;}
 restorePanel(rs);if(tab==='drive'&&!rs.error)await listRestoreCopies(rs);
}
async function listRestoreCopies(rs){
 if(!restoreActive(rs)||rs.loading)return;rs.loading=true;rs.error='';restorePanel(rs);
 try{
  const result=await B.call(rs.connection,'list',{cursor:rs.cursor});if(!restoreActive(rs)||rs.epoch!==backupEpoch)return;
  const byId=new Map([...rs.files,...result.copies].map(f=>[f.fileId,f]));rs.files=[...byId.values()].sort((a,b)=>(b.createdAt||B.dateFromName(b.name)).localeCompare(a.createdAt||B.dateFromName(a.name)));rs.cursor=result.cursor;
 }catch(e){if(!restoreActive(rs))return;rs.error=e.message;rs.upgrade=e.code==='UPGRADE';}
 finally{rs.loading=false;restorePanel(rs);}
}
function restoreWritable(){return driveWritable()||(backupConflict&&sameDrive(driveProof));}
function confirmRestore(snapshot,reason='before-restore'){
 if(!restoreWritable()){driveGuard(true);return;}const d=snapshot.data;closeModal();confirmation(`¿Restaurar la cartera personal${snapshot.createdAt?' a la copia de '+backupTime(snapshot.createdAt):''}? Contiene ${d.purchases.length} compras, ${d.sales.length} ventas y ${d.dividends.length} dividendos. Se sustituirán los datos actuales. Antes se guardará el estado actual en el historial local de este dispositivo.`,()=>applyRestore(d,snapshot.fromLatest?{createdAt:snapshot.createdAt,digest:snapshot.digest,fromLatest:true}:null,reason));
}
async function applyRestore(next,meta=null,reason='before-restore'){
 if(restoreBusy||!restoreWritable())return;restoreBusy=true;
 try{
  await backupQueue;if(backupDrainTask)await backupDrainTask;await backupInit();const before=JSON.stringify(state.real);
  // Snapshot the current state in the local history before replacing it.
  // The safety copy below still protects it if the history is unavailable.
  try{await snapshotHistory(reason);}
  catch{backupLocalError='No se pudo guardar el estado anterior en el historial local; se conserva su copia local de seguridad.';}
  if(ledgerTrusted&&B.eligible(state.real)){
   const prior=await B.record(B.prepare(M,state.real));
   try{await B.put(prior);}catch{throw Error('No se pudo conservar una copia de la cartera actual. Descarga una copia JSON antes de volver a intentarlo. No se ha modificado la cartera.');}
   if(!backupRows.some(r=>r.id===prior.id))backupRows.push(prior);backupRows.sort(backupSort);
   backupLocalError='';backupRefreshCard();
  }
  if(!restoreWritable())throw Error('Conecta Google Drive antes de restaurar. La cartera se conserva.');
  if(before!==JSON.stringify(state.real))throw Error('La cartera cambió durante la recuperación. Vuelve a seleccionar la copia.');
  // Persist the replacement atomically before switching the in-memory portfolio.
  const normalized=M.normalize(next),replacement={...state,mode:'real',real:normalized};
  try{if(typeof BurtsaDesktop!=='undefined'){BurtsaDesktop.save(replacement);try{localStorage.setItem(M.KEY,JSON.stringify(replacement));}catch{}}else localStorage.setItem(M.KEY,JSON.stringify(replacement));}catch{throw Error('No se pudo guardar la cartera recuperada. Los datos actuales se conservan.');}
  state=replacement;storeOk=true;ledgerTrusted=true;loadError='';divSyncEpoch++;marketReset();marketRunMessage='';marketErrors={};search=opSearch='';filter='all';order='default';
  backupConflict=false;backupConflictInfo=null;backupConflictPrompted='';backupDriveError='';backupLastTry=0;
  if(meta?.fromLatest){
   // The imported snapshot is already the Drive copy: remember it as known
   // and mark the local capture confirmed, so it is not re-uploaded (which
   // would make the other device see a spurious newer copy).
   backupRememberKnown(meta);
   await backupObserve(true,false,false,true);await backupInit();
   const newest=backupRows.at(-1),c=configuredDrive();
   if(newest&&c){newest.uploaded=B.protectEndpoint(c.endpoint);try{await B.put(newest);await compactConfirmed(newest);}catch{backupLocalError='La copia se importó, pero no se pudo actualizar su estado local.';}
    try{B.saveSettings(B.withKnown({...B.settings(),last:new Date().toISOString(),lastFile:B.LATEST},meta));}catch{}}
   backupRemoteCheckAt=Date.now();backupRemoteCheckKey=B.settings().knownCreatedAt+'|'+B.settings().knownDigest;
  }else backupObserve(true,false,true,true);
  navigate('portfolio');toast('Copia de seguridad restaurada correctamente.');
 }catch(e){toast(e.message||'No se pudo restaurar la copia.',true);}
 finally{restoreBusy=false;backupRefreshCard();}
}
async function readDriveCopy(id){
 const rs=restoreSession,r=rs?.files.find(f=>f.fileId===id);if(!r||!restoreActive(rs)||rs.loading||restoreBusy)return;
 rs.loading=true;rs.error='';restorePanel(rs);
 try{const x=await B.call(rs.connection,'read',r);if(!restoreActive(rs)||rs.epoch!==backupEpoch)return;const snap=await B.verifySnapshot(M,x.body,x.digest,r.name);if(r.name===B.LATEST&&r.createdAt&&r.createdAt!==snap.createdAt)throw Error('La copia de Drive cambió mientras la consultabas. Vuelve a abrir Restaurar copia.');snap.fromLatest=r.name===B.LATEST;if(restoreActive(rs)&&rs.epoch===backupEpoch)confirmRestore(snap);}
 catch(e){if(restoreActive(rs)){rs.error=e.message;rs.upgrade=e.code==='UPGRADE';}}
 finally{rs.loading=false;restorePanel(rs);}
}
async function localBackupAction(id,restore){
 const r=backupRows.find(x=>x.id===id);if(!r||restoreBusy)return;const initialModal=$('#modalBody').innerHTML;
 try{const snap=await B.verifySnapshot(M,r.body,r.id);if(!restore){download(B.filename(r),r.body,'application/json');return;}if($('#modal').open&&$('#modalBody').innerHTML===initialModal)confirmRestore(snap);}
 catch(e){toast(e.message,true);}
}
async function restoreFromFile(file){
 try{if(!file)return;if(file.size>15e6)throw Error('El archivo supera el límite de 15 MB.');const raw=JSON.parse(await file.text());if(raw?.format!=='BURTSA Portfolio'||raw.version!==1||raw.mode!=='real'||!raw.data)throw Error('Selecciona una copia JSON de tu cartera personal.');const next=M.normalize(raw.data);confirmRestore({data:next,createdAt:typeof raw.createdAt==='string'&&Number.isFinite(Date.parse(raw.createdAt))?raw.createdAt:''},'before-import');}catch(e){toast(e.message,true);}
}

function openPairing(){
 const c=configuredDrive();if(!c){toast('Conecta y verifica Google Drive antes de emparejar otro dispositivo.',true);return;}
 let link;try{link=B.encodePairing(c);}catch(e){toast(e.message,true);return;}
 let qr='';try{const q=qrcode(0,'M');q.addData(link);q.make();qr=q.createSvgTag(5,16,'Código QR de emparejamiento','Emparejar dispositivo');}catch{qr='<div class="notice warning">No se pudo generar el QR. Copia el código en texto.</div>';}
 modal('Conectar otro dispositivo',`<p class="modal-sub">Escanea este código QR con la cámara de tu móvil. Se abrirá BURTSA en Android, guardará la conexión de copias y descargará automáticamente tu última copia de Drive, sin teclear la URL ni la clave.</p>
 <div class="pair-qr">${qr}</div>
 <div class="notice warning"><strong>Trata este QR como una contraseña:</strong> contiene la conexión de tus copias. No compartas capturas de esta pantalla y ciérrala en cuanto el móvil se haya conectado.</div>
 <p class="market-help">Si la cámara no lo reconoce, copia el código y pégalo en el móvil en Configuración → Conectar con código.</p>
 <textarea id="pairCodeText" class="google-copy" rows="4" readonly aria-label="Código de emparejamiento">${esc(link)}</textarea>
 <div class="modal-actions"><button type="button" class="button ghost" data-action="backupPairCopy">Copiar código</button><button type="button" class="button primary" data-action="close">Cerrar</button></div>`);
}
function openPairImport(){
 modal('Conectar con código',`<p class="modal-sub">Pega el código de emparejamiento generado en tu PC (Configuración → Conectar otro dispositivo). BURTSA verificará la conexión y descargará automáticamente la última copia de Drive.</p>
 <form id="pairImportForm"><div class="form-grid"><label class="full">Código de emparejamiento<textarea name="code" rows="4" required autocomplete="off" placeholder="burtsa://connect?v=1&d=…"></textarea></label></div>
 <div id="formError" class="form-error" role="alert"></div>
 <div class="modal-actions"><button type="button" class="button ghost" data-action="close">Cancelar</button><button type="submit" class="button primary">Conectar e importar</button></div></form>`);
 const f=$('#pairImportForm');
 f.onsubmit=async e=>{e.preventDefault();const code=new FormData(f).get('code');for(const el of f.elements)el.disabled=true;err('Verificando la conexión y descargando tu copia…');
  try{await connectPairing(String(code||''));}catch(ex){if($('#pairImportForm')===f){err(ex.message||'No se pudo conectar.');for(const el of f.elements)el.disabled=false;}}};
}
async function connectPairing(text){
 const pairing=B.decodePairing(text);
 const result=await B.call(pairing,'test');
 if(result.version!==3)throw Error('Actualiza el código de copias V3 en el PC antes de emparejar.');
 const connection={endpoint:pairing.endpoint,folderId:result.folderId,token:pairing.token};
 // Read the latest snapshot before saving anything, so a failure changes nothing.
 const list=await B.call(connection,'list',{cursor:''});
 const latest=list.copies.find(f=>f.name===B.LATEST);
 let snapshot=null;
 if(latest){const x=await B.call(connection,'read',latest);snapshot=await B.verifySnapshot(M,x.body,x.digest,latest.name);}
 B.saveConnection({endpoint:connection.endpoint,folderId:connection.folderId,enabled:true,remember:true,enabledAt:new Date().toISOString(),last:'',lastFile:''},connection.token);
 backupEpoch++;driveProof=configuredDrive();backupDriveError='';backupConflict=false;backupLastTry=0;
 await backupInit();
 if(!snapshot){setDrivePhase('ready');closeModal();toast('Drive conectado. Aún no hay ninguna copia en Drive.');driveGoReal();return;}
 if(!B.eligible(state.real)){
  // Empty or demo-only local portfolio: import directly.
  setDrivePhase('ready');closeModal();await applyRestore(snapshot.data,{createdAt:snapshot.createdAt,digest:snapshot.digest,fromLatest:true},'before-pairing-import');return;
 }
 setDrivePhase('ready');closeModal();
 const d=snapshot.data;
 confirmation(`Se ha descargado tu última copia de Drive (${backupTime(snapshot.createdAt)}): ${d.purchases.length} compras, ${d.sales.length} ventas y ${d.dividends.length} dividendos. ¿Sustituir tu cartera local actual por esa copia? Se guardará una copia previa del estado actual. Si cancelas, se conservará tu cartera local y pasará a ser la copia de Drive al sincronizar.`,
  ()=>applyRestore(d,{createdAt:snapshot.createdAt,digest:snapshot.digest,fromLatest:true},'before-pairing-import'),
  ()=>{toast('Se conserva tu cartera local; se sincronizará con Drive.');backupRememberKnown(snapshot);backupObserve(true,true);});
}

globalThis.BurtsaPairingConnect=text=>{connectPairing(String(text||'')).catch(e=>toast(e.message||'No se pudo conectar con el código de emparejamiento.',true));};
function backupAction(a,id){
 switch(a){
  case'backupConnect':driveStartRequested=false;closeModal();openBackupSetup();return true;
  case'backupStart':driveStart();return true;
  case'backupVerify':verifyDrive(true);return true;
  case'backupCode':copyBackupCode();return true;
  case'backupDisconnect':closeModal();confirmation('¿Desconectar Drive? La cartera personal quedará en solo lectura. Los archivos ya guardados y los datos del navegador se conservan.',()=>{try{B.disconnect();backupEpoch++;driveProof=null;backupDriveError='';backupConflictInfo=null;backupConflict=false;setDrivePhase('locked');toast('Drive desconectado. La cartera personal queda en solo lectura.');}catch{toast('No se pudo retirar la conexión.',true);}});return true;
  case'backupNow':if(!B.eligible(state.real)){toast('No hay operaciones personales para guardar.',true);return true;}backupLastTry=0;backupObserve(true).then(()=>{backupPump(true);if(!B.settings().enabled)toast(backupLocalError||'Copia local creada. Conecta Drive para protegerla fuera del navegador.',!!backupLocalError);});return true;
  case'backupHistory':openBackupHistory();return true;
  case'backupHistoryRestore':historySnapshotAction(id,'restore');return true;
  case'backupHistoryDownload':historySnapshotAction(id,'download');return true;
  case'backupHistoryDelete':historySnapshotAction(id,'delete');return true;
  case'backupRestore':openRestore(B.settings().endpoint?'drive':'local');return true;
  case'backupConflictResolve':backupConflictModal();return true;
  case'backupConflictImport':backupResolveConflict('import');return true;
  case'backupConflictOverwrite':backupResolveConflict('overwrite');return true;
  case'backupConflictLater':backupResolveConflict('later');return true;
  case'backupPair':openPairing();return true;
  case'backupPairImport':openPairImport();return true;
  case'backupPairCopy':{const el=$('#pairCodeText');if(el){el.select();(navigator.clipboard?.writeText(el.value)||Promise.reject()).then(()=>toast('Código copiado. Trátalo como una contraseña.')).catch(()=>toast('Pulsa Ctrl+C para copiar el código.'));}return true;}
  case'backupRestoreDrive':openRestore('drive');return true;
  case'backupRestoreLocalList':openRestore('local');return true;
  case'backupRestoreMore':if(restoreSession?.cursor)listRestoreCopies(restoreSession);return true;
  case'backupRead':readDriveCopy(id);return true;
  case'backupUpgrade':closeModal();openBackupSetup();return true;
  case'backupRestoreFile':if(restoreWritable())$('#restoreBackupFile').click();else driveGuard(true);return true;
  case'backupDownloadLocal':localBackupAction(id,false);return true;
  case'backupRestoreLocal':localBackupAction(id,true);return true;
  default:return false;
 }
}
