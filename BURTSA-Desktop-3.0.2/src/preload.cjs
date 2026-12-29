'use strict';
const {contextBridge,ipcRenderer}=require('electron');
function unwrap(r){if(!r?.ok)throw Error(r?.error||'Operación local no disponible.');return r.value;}
contextBridge.exposeInMainWorld('BurtsaNative',{
 platform:'desktop',
 installUpdate:async(url,name,digest)=>unwrap(await ipcRenderer.invoke('burtsa:install-update',url,name,digest||'')),
 load:()=>unwrap(ipcRenderer.sendSync('burtsa:load')),
 save:raw=>unwrap(ipcRenderer.sendSync('burtsa:save',raw)),
 backupForUpdate:()=>unwrap(ipcRenderer.sendSync('burtsa:backup')),
 openData:async()=>unwrap(await ipcRenderer.invoke('burtsa:open-data')),
 quit:async()=>unwrap(await ipcRenderer.invoke('burtsa:quit')),
 relay:async request=>unwrap(await ipcRenderer.invoke('burtsa:relay',request)),
 secretAvailable:()=>unwrap(ipcRenderer.sendSync('burtsa:secret-available')),
 secretEncrypt:plain=>unwrap(ipcRenderer.sendSync('burtsa:secret-encrypt',plain)),
 secretDecrypt:cipher=>unwrap(ipcRenderer.sendSync('burtsa:secret-decrypt',cipher)),
 notificationStatus:()=>unwrap(ipcRenderer.sendSync('burtsa:notification-status')),
 requestNotifications:()=>unwrap(ipcRenderer.sendSync('burtsa:notification-status')),
 notifyAlerts:(title,body,tag)=>unwrap(ipcRenderer.sendSync('burtsa:notify-alerts',title,body,tag)),
 onOpenAlerts:cb=>ipcRenderer.on('burtsa:open-alerts',()=>cb())
});
