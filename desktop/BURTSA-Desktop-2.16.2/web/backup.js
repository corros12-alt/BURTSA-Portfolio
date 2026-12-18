/* Automatic versioned backup helpers. No market credentials are part of a backup. */
(function(root){'use strict';
const PREF='burtsa.backup.drive.v28',SECRET='burtsa.backup.drive.secret.v28',DB='burtsa.safety.copies.v28',LIMIT=30,MAX_BYTES=8_000_000;
const endpointOK=x=>typeof x==='string'&&/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{10,250}\/exec$/.test(x);
const tokenOK=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const folderOK=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{10,160}$/.test(x);
const nameOK=x=>typeof x==='string'&&/^BURTSA-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[a-f0-9]{16}\.json$/.test(x);
const dateFromName=x=>nameOK(x)?x.slice(7,17)+'T'+x.slice(18,20)+':'+x.slice(21,23)+':'+x.slice(24,26)+'.'+x.slice(27,30)+'Z':'';
const safeDate=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
function settings(){try{const p=JSON.parse(localStorage.getItem(PREF)||'{}');return {endpoint:endpointOK(p.endpoint)?p.endpoint:'',folderId:folderOK(p.folderId)?p.folderId:'',enabled:p.enabled===true,remember:p.remember===true,enabledAt:safeDate(p.enabledAt)?p.enabledAt:'',last:safeDate(p.last)?p.last:'',lastFile:typeof p.lastFile==='string'?p.lastFile.slice(0,200):''};}catch{return {endpoint:'',folderId:'',enabled:false,remember:false,enabledAt:'',last:'',lastFile:''};}}
function token(){try{return sessionStorage.getItem(SECRET)||localStorage.getItem(SECRET)||'';}catch{return '';}}
function saveConnection(s,t){if(!endpointOK(s.endpoint)||!tokenOK(t)||!folderOK(s.folderId))throw Error('Conexión no válida.');const a=s.remember?localStorage:sessionStorage,b=s.remember?sessionStorage:localStorage;a.setItem(SECRET,t);b.removeItem(SECRET);localStorage.setItem(PREF,JSON.stringify(s));}
function saveSettings(s){localStorage.setItem(PREF,JSON.stringify(s));}
function disconnect(){localStorage.removeItem(PREF);localStorage.removeItem(SECRET);sessionStorage.removeItem(SECRET);}
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
function eligible(d){return !!(d.purchases?.length||d.sales?.length||d.splits?.length||d.dividends?.length||d.dividendEvents?.length||d.alerts?.length);}
function prepare(M,data,day=M.dateToday(),createdAt=new Date().toISOString(),allowEmpty=false){
 const d=M.normalize(data);if(!eligible(d)&&!allowEmpty)return null;
 const manualQuotes=Object.fromEntries(Object.entries(d.quotes).filter(([,q])=>!q.source||q.source==='Manual').sort(([a],[b])=>a.localeCompare(b)));
 const manualNativeQuotes=Object.fromEntries(Object.entries(d.nativeQuotes||{}).filter(([,q])=>q.source==='Manual').sort(([a],[b])=>a.localeCompare(b)));
 const ledger=JSON.stringify({purchases:d.purchases,sales:d.sales,...(d.splits?.length?{splits:d.splits}:{}),dividends:d.dividends,dividendEvents:d.dividendEvents,alerts:d.alerts,marketLinks:d.marketLinks,googleLinks:d.googleLinks,manualQuotes,...(Object.keys(manualNativeQuotes).length?{manualNativeQuotes}:{})});
 const body=JSON.stringify({format:'BURTSA Portfolio',version:1,mode:'real',createdAt,data:d});
 return {body,ledger,day,createdAt,counts:{buys:d.purchases.length,sales:d.sales.length,dividends:d.dividends.length}};
}
async function record(p){if(!p)return null;const bytes=new TextEncoder().encode(p.body).length;return {id:await digest(p.body),ledger:await digest(p.ledger),body:p.body,day:p.day,createdAt:p.createdAt,counts:p.counts,bytes,uploaded:''};}
function shouldCapture(last,r,force=false){return !!r&&(force||!last||last.day!==r.day||last.ledger!==r.ledger);}
let opening=null;
function openDB(){if(!opening)opening=new Promise((resolve,reject)=>{if(!root.indexedDB){reject(Error('El navegador no admite el historial local.'));return;}const r=root.indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('snapshots'))r.result.createObjectStore('snapshots',{keyPath:'id'});};r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result);};r.onerror=()=>reject(r.error||Error('No se pudo abrir el historial local.'));r.onblocked=()=>reject(Error('El historial local está bloqueado.'));});return opening;}
async function tx(mode,act){const db=await openDB();return new Promise((resolve,reject)=>{const t=db.transaction('snapshots',mode);let value;const request=act(t.objectStore('snapshots'));if(request)request.onsuccess=()=>value=request.result;t.oncomplete=()=>resolve(value);t.onerror=t.onabort=()=>reject(t.error||Error('No se pudo guardar la copia local.'));});}
const load=()=>tx('readonly',s=>s.getAll());
const put=r=>tx('readwrite',s=>s.put(r));
const remove=ids=>tx('readwrite',s=>{for(const id of ids)s.delete(id);});
function prune(records){const ordered=[...records].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id));let bytes=0;return ordered.filter((r,i)=>{bytes+=r.bytes||0;return i>0&&(i>=LIMIT||bytes>32_000_000);}).map(r=>r.id);}
const filename=r=>'BURTSA-'+r.createdAt.replace(/[:.]/g,'-')+'-'+r.id.slice(0,16)+'.json';
function script(t,version=2){
 if(!tokenOK(t))throw Error('La clave privada debe tener 64 caracteres hexadecimales.');
 return `// BURTSA Portfolio · Copias privadas en Google Drive V${version}
const BURTSA_BACKUP_TOKEN = "${t}";
const BURTSA_BACKUP_FOLDER = "BURTSA - Copias de seguridad";
const MAX_BACKUP_BYTES = 8000000;

function configurarCopiasBurtsa() {
  const p = PropertiesService.getScriptProperties();
  const old = p.getProperty("BURTSA_BACKUP_FOLDER_ID");
  if (old) { const f = DriveApp.getFolderById(old); console.log("Carpeta: " + f.getUrl()); return; }
  const folder = DriveApp.createFolder(BURTSA_BACKUP_FOLDER);
  p.setProperty("BURTSA_BACKUP_FOLDER_ID", folder.getId());
  console.log("Carpeta creada: " + folder.getUrl());
}

function doPost(e) {
  const json = x => ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
  let lock;
  try {
    const raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 16000000) return json({error:"SIZE"});
    const b = JSON.parse(raw);
    if (b.token !== BURTSA_BACKUP_TOKEN) return json({error:"AUTH"});
    const id = PropertiesService.getScriptProperties().getProperty("BURTSA_BACKUP_FOLDER_ID");
    if (!id) return json({error:"SETUP"});
    const folder = DriveApp.getFolderById(id);
    if (b.action === "test") return json({ok:true,version:${version},folderId:id});
    ${version===2?readScript():''}
    if (b.action === "save" && b.folderId !== id) return json({error:"FOLDER"});
    if (b.action !== "save" || typeof b.body !== "string" || !/^[a-f0-9]{64}$/.test(b.digest)) return json({error:"FORMAT"});
    const bytes = Utilities.newBlob(b.body).getBytes();
    if (bytes.length > MAX_BACKUP_BYTES) return json({error:"SIZE"});
    const hash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes).map(v => (v & 255).toString(16).padStart(2,"0")).join("");
    if (hash !== b.digest) return json({error:"FORMAT"});
    const v = JSON.parse(b.body);
    if (v.format !== "BURTSA Portfolio" || v.version !== 1 || v.mode !== "real" || !v.data || v.data.version !== 1 ||
        !Array.isArray(v.data.purchases) || !Array.isArray(v.data.sales) || !Array.isArray(v.data.dividends) ||
        typeof v.createdAt !== "string" || !/^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$/.test(v.createdAt)) return json({error:"FORMAT"});
    const name = "BURTSA-" + v.createdAt.replace(/[:.]/g,"-") + "-" + hash.slice(0,16) + ".json";
    lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) return json({error:"BUSY"});
    // Idempotent retry: only use an existing file if its content is identical.
    const existing = folder.getFilesByName(name);
    while(existing.hasNext()) {
      const file = existing.next();
      if (file.getBlob().getDataAsString("UTF-8") === b.body)
        return json({ok:true,version:${version},folderId:id,fileId:file.getId(),name,digest:hash});
    }
    const file = folder.createFile(name,b.body,"application/json");
    return json({ok:true,version:${version},folderId:id,fileId:file.getId(),name,digest:hash});
  } catch(err) { return json({error:"DRIVE"}); }
  finally { if (lock && lock.hasLock()) lock.releaseLock(); }
}
`;
}
// The read path only accepts files created by BURTSA in the owner's configured folder.
function readScript(){return String.raw`
    if (b.action === "list" || b.action === "read") {
      if (b.folderId !== id) return json({error:"FOLDER"});
      const validName = n => typeof n === "string" && /^BURTSA-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[a-f0-9]{16}\.json$/.test(n);
      function inFolder(f) {
        if (f.isTrashed() || f.getMimeType() !== "application/json") return false;
        const parents = f.getParents();
        while (parents.hasNext()) if (parents.next().getId() === id) return true;
        return false;
      }
      if (b.action === "list") {
        if (b.cursor && (typeof b.cursor !== "string" || b.cursor.length > 8192)) return json({error:"FORMAT"});
        const it = b.cursor ? DriveApp.continueFileIterator(b.cursor) : folder.getFiles();
        const copies = []; let scanned = 0;
        while(it.hasNext() && scanned < 60) {
          const f = it.next(); scanned++;
          const name = f.getName();
          if (validName(name) && inFolder(f)) copies.push({fileId:f.getId(),name,bytes:f.getSize()});
        }
        return json({ok:true,version:2,folderId:id,copies,cursor:it.hasNext()?it.getContinuationToken():""});
      }
      if (typeof b.fileId !== "string" || !/^[A-Za-z0-9_-]{10,160}$/.test(b.fileId) || !validName(b.name)) return json({error:"FORMAT"});
      const f = DriveApp.getFileById(b.fileId);
      if (!inFolder(f) || f.getName() !== b.name) return json({error:"FILE"});
      if (f.getSize() > MAX_BACKUP_BYTES) return json({error:"SIZE"});
      const body = f.getBlob().getDataAsString("UTF-8");
      const bytes = Utilities.newBlob(body).getBytes();
      if (bytes.length > MAX_BACKUP_BYTES) return json({error:"SIZE"});
      const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes).map(v => (v & 255).toString(16).padStart(2,"0")).join("");
      if (!b.name.endsWith("-" + digest.slice(0,16) + ".json")) return json({error:"INTEGRITY"});
      return json({ok:true,version:2,folderId:id,fileId:b.fileId,name:b.name,body,digest});
    }
`;}
async function verifySnapshot(M,body,hash,name=''){
 if(typeof body!=='string'||(name&&new TextEncoder().encode(body).length>MAX_BYTES)||!tokenOK(hash)||await digest(body)!==hash)throw Error('La copia no supera la comprobación de integridad.');
 const raw=JSON.parse(body),d=raw?.data;
 if(raw?.format!=='BURTSA Portfolio'||raw.version!==1||raw.mode!=='real'||!safeDate(raw.createdAt)||!d||!Array.isArray(d.purchases)||!Array.isArray(d.sales)||!Array.isArray(d.dividends))throw Error('Copia de cartera personal no válida.');
 if(name&&(!nameOK(name)||dateFromName(name)!==raw.createdAt||filename({createdAt:raw.createdAt,id:hash})!==name))throw Error('La copia no coincide con el archivo seleccionado.');
 return {data:M.normalize(d),createdAt:raw.createdAt};
}
async function call(connection,action,r=null){
 if(!endpointOK(connection.endpoint)||!tokenOK(connection.token))throw Error('Configura primero la conexión con Drive.');
 if(action==='save'&&r&&r.bytes>MAX_BYTES)throw Error('La copia supera 8 MB; descarga el archivo JSON manualmente.');
 let response;try{response=await fetch('/api/backup/drive',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({endpoint:connection.endpoint,token:connection.token,action,...(action==='save'?{body:r.body,digest:r.id,folderId:connection.folderId}:action==='list'?{folderId:connection.folderId,cursor:r?.cursor||''}:action==='read'?{folderId:connection.folderId,fileId:r.fileId,name:r.name}:{})}),signal:AbortSignal.timeout(60000)});}catch{throw Error('No se pudo conectar con Drive. La copia local se conserva.');}
 let x;try{x=await response.json();}catch{throw Error('Respuesta inesperada de Drive.');}
 if(!response.ok||x.ok!==true||![1,2].includes(x.version)||!folderOK(x.folderId)||(action!=='test'&&x.folderId!==connection.folderId)||(action==='save'&&(x.digest!==r.id||x.name!==filename(r)||!folderOK(x.fileId)))){const e=Error(x.error||'Drive no ha confirmado la copia.');e.code=x.code;throw e;}
 if(['list','read'].includes(action)&&x.version!==2){const e=Error('Actualiza el script de copias a la versión 2 para recuperar desde Drive.');e.code='UPGRADE';throw e;}
 if(action==='list'&&(!Array.isArray(x.copies)||x.copies.length>60||x.copies.some(f=>!folderOK(f.fileId)||!nameOK(f.name)||!Number.isSafeInteger(f.bytes)||f.bytes<0)||typeof x.cursor!=='string'||x.cursor.length>8192))throw Error('Listado de copias no válido.');
 if(action==='read'&&(x.fileId!==r.fileId||x.name!==r.name||!tokenOK(x.digest)||typeof x.body!=='string'))throw Error('Drive no devolvió el archivo seleccionado.');
 return x;
}
const api={LIMIT,MAX_BYTES,endpointOK,tokenOK,folderOK,settings,token,saveConnection,saveSettings,disconnect,digest,eligible,prepare,record,shouldCapture,load,put,remove,prune,filename,nameOK,dateFromName,script,call,verifySnapshot};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BurtsaBackup=api;
})(globalThis);
