'use strict';
const {app,BrowserWindow,dialog,ipcMain,Notification,protocol,safeStorage,shell}=require('electron');
const fs=require('node:fs'),path=require('node:path'),net=require('node:net');
const {makeStorage}=require('./storage.cjs'),{relay}=require('./relay.cjs'),{installUpdate}=require('./update-installer.cjs');
const VERSION='3.1.3',BASE='burtsa://app/',WEB=path.join(__dirname,'..','web');
const dir=process.platform==='win32'?path.join(process.env.LOCALAPPDATA||app.getPath('appData'),'BURTSA Portfolio'):path.join(app.getPath('userData'),'BURTSA Portfolio');
fs.mkdirSync(dir,{recursive:true});
app.setPath('userData',path.join(dir,'ElectronProfile'));
app.setAppUserModelId('org.burtsa.portfolio');
protocol.registerSchemesAsPrivileged([{scheme:'burtsa',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
let win,store,guard;
const lock=app.requestSingleInstanceLock();
if(!lock){app.quit();}else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});
 app.whenReady().then(start).catch(()=>{dialog.showErrorBox('BURTSA','No se pudo iniciar BURTSA. Cierra la versión anterior desde Configuración → Cerrar BURTSA e inténtalo de nuevo. Tu archivo de cartera no se ha eliminado.');app.quit();});
}
function sender(e){const frame=e.senderFrame;if(!win||e.sender!==win.webContents||!frame||frame!==win.webContents.mainFrame||frame.url!==BASE)throw Error('Acceso local no autorizado.');}
function result(fn,e,args){try{sender(e);return {ok:true,value:fn(...args)};}catch(err){return {ok:false,error:err.message||'Operación local fallida.'};}}
function sync(channel,fn){ipcMain.on('burtsa:'+channel,(e,...args)=>{e.returnValue=result(fn,e,args);});}
function asyncHandler(channel,fn){ipcMain.handle('burtsa:'+channel,async(e,...args)=>{try{sender(e);return {ok:true,value:await fn(...args)};}catch(err){return {ok:false,error:err.message||'Operación local fallida.'};}});}
function protectLegacy(){
 // No HTTP server: simply hold the previous application's exclusive port to prevent
 // concurrent access to the shared ledger. Connections are immediately closed.
 return new Promise((resolve,reject)=>{guard=net.createServer(s=>s.destroy());guard.once('error',reject);guard.listen({port:38641,host:'127.0.0.1',exclusive:true},resolve);});
}
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.ico':'image/x-icon','.png':'image/png'};
const CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
function asset(req){
 const u=new URL(req.url),name=u.pathname==='/'?'index.html':u.pathname.slice(1);
 if(u.hostname!=='app'||!['GET','HEAD'].includes(req.method)||!/^[a-zA-Z0-9_.-]+$/.test(name)||!MIME[path.extname(name)])return new Response('No encontrado',{status:404});
 try{const body=fs.readFileSync(path.join(WEB,name));return new Response(req.method==='HEAD'?null:body,{headers:{'Content-Type':MIME[path.extname(name)],'Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'}});}
 catch{return new Response('No encontrado',{status:404});}
}
function external(url){
 try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.port)return;
  if(u.hostname==='github.com'&&/^\/corros12-alt\/BURTSA-Portfolio\/releases\/download\/v[\d.]+(?:-desktop\.\d+)?\/(?:BURTSA-(?:Setup|Portable)-[\d.]+-Windows-x64\.(?:exe|zip|7z)|SHA256SUMS-BURTSA-[\d.]+\.txt)$/.test(u.pathname)){
   // Download from the official release in our own window. The in-app
   // updater (update-installer.cjs) is the only path that opens an
   // installer, and only the exact verified official one.
   win.webContents.downloadURL(u.href);return;
  }
  const allowed=['sheets.google.com','script.google.com','drive.google.com','eodhd.com','noticias.juridicas.com'];
  if(allowed.includes(u.hostname)||(u.hostname==='github.com'&&u.pathname.startsWith('/corros12-alt/BURTSA-Portfolio/releases/')))shell.openExternal(u.href).catch(()=>{});
 }catch{}
}
async function start(){
 await protectLegacy();
 store=makeStorage(dir);
 // Refuse to start with damaged or unbacked-up existing data rather than overwrite it.
 try{store.load();}catch{dialog.showErrorBox('BURTSA · Datos locales','No se pudo leer o respaldar la cartera anterior. No se modificarán los datos. Revisa la carpeta BURTSA Portfolio de tu usuario.');app.quit();return;}
 protocol.handle('burtsa',asset);
 sync('load',()=>store.load());
 sync('save',raw=>store.save(raw));
 sync('backup',()=>store.backupForUpdate());
 // Connection secrets are encrypted at rest with the OS key store (DPAPI on
 // Windows). Only ciphertext reaches web storage; see web/secrets.js.
 sync('secret-available',()=>safeStorage.isEncryptionAvailable());
 sync('secret-encrypt',plain=>{if(typeof plain!=='string'||!plain||plain.length>4096)throw Error('Secreto no válido.');if(!safeStorage.isEncryptionAvailable())throw Error('Cifrado del sistema no disponible.');return safeStorage.encryptString(plain).toString('base64');});
 sync('secret-decrypt',cipher=>{if(typeof cipher!=='string'||!cipher||cipher.length>8192||!/^[A-Za-z0-9+/=]+$/.test(cipher))throw Error('Secreto cifrado no válido.');if(!safeStorage.isEncryptionAvailable())throw Error('Cifrado del sistema no disponible.');return safeStorage.decryptString(Buffer.from(cipher,'base64'));});
 // System notifications for triggered price alerts (opt-in in the web
 // layer; no extra permission on desktop). Clicking focuses BURTSA and
 // opens the alerts view. Windows may still mute them from its settings.
 sync('notification-status',()=>Notification.isSupported()?'granted':'unavailable');
 sync('notify-alerts',(title,body,tag)=>{
  if(typeof title!=='string'||!title||title.length>120||typeof body!=='string'||!body||body.length>600||typeof tag!=='string'||!/^[a-z0-9-]{1,40}$/.test(tag))throw Error('Notificación no válida.');
  if(!Notification.isSupported())return false;
  const n=new Notification({title,body,icon:path.join(WEB,'logo-burtsa.png')});
  n.on('click',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus();win.webContents.send('burtsa:open-alerts');}});
  n.show();return true;
 });
 asyncHandler('open-data',async()=>{const error=await shell.openPath(dir);if(error)throw Error('No se pudo abrir la carpeta local.');});
 // Self-update: download the exact official installer, verify its SHA-256
 // against GitHub's digest and open it. Revalidated in update-installer.cjs.
 asyncHandler('install-update',(url,name,digest)=>installUpdate({url,name,digest},{dir,openPath:p=>shell.openPath(p)}));
 asyncHandler('quit',()=>{setTimeout(()=>app.quit(),100);});
 asyncHandler('relay',relay);
 win=new BrowserWindow({title:'BURTSA Portfolio '+VERSION,width:1450,height:950,minWidth:880,minHeight:620,backgroundColor:'#101722',show:false,autoHideMenuBar:true,icon:path.join(WEB,'icon.ico'),
   webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,webviewTag:false,allowRunningInsecureContent:false,devTools:false}});
 win.removeMenu();
 win.webContents.setWindowOpenHandler(({url})=>{external(url);return {action:'deny'};});
 win.webContents.on('will-navigate',(e,url)=>{if(url!==BASE)e.preventDefault();});
 win.webContents.on('will-redirect',e=>e.preventDefault());
 win.webContents.on('will-attach-webview',e=>e.preventDefault());
 win.webContents.session.setPermissionRequestHandler((_wc,_p,cb)=>cb(false));
 win.webContents.session.setPermissionCheckHandler(()=>false);
 win.once('ready-to-show',()=>win.show());
 win.on('closed',()=>{win=null;});
 win.webContents.on('render-process-gone',()=>{dialog.showErrorBox('BURTSA','La ventana se ha cerrado inesperadamente. Los datos guardados se conservan.');app.quit();});
 await win.loadURL(BASE);
}
app.on('window-all-closed',()=>app.quit());
app.on('will-quit',()=>{if(guard)guard.close();});
