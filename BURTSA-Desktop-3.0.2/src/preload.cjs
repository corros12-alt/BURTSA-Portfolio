'use strict';
const {contextBridge,ipcRenderer}=require('electron');
function unwrap(r){if(!r?.ok)throw Error(r?.error||'Operación local no disponible.');return r.value;}
contextBridge.exposeInMainWorld('BurtsaNative',{
 load:()=>unwrap(ipcRenderer.sendSync('burtsa:load')),
 save:raw=>unwrap(ipcRenderer.sendSync('burtsa:save',raw)),
 backupForUpdate:()=>unwrap(ipcRenderer.sendSync('burtsa:backup')),
 openData:async()=>unwrap(await ipcRenderer.invoke('burtsa:open-data')),
 quit:async()=>unwrap(await ipcRenderer.invoke('burtsa:quit')),
 relay:async request=>unwrap(await ipcRenderer.invoke('burtsa:relay',request))
});
