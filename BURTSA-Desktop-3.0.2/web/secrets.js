/* Local secret storage: connection keys (Drive, Google Finance, EODHD) are
   encrypted at rest with the operating system key store through the native
   bridge (Electron safeStorage/DPAPI on desktop, Android Keystore on
   Android). Only ciphertext is kept in local/session storage; plaintext
   exists only in memory while the app runs. Secrets never enter portfolio
   backups or the local snapshot history. If the system key store is not
   available the previous plaintext behaviour is kept and Configuración
   shows a discreet notice. Legacy plaintext values are migrated (encrypted
   and overwritten) the first time they are read after updating. */
(function(root){
'use strict';
const PREFIX='enc:v1:';
const CIPHER_OK=/^[A-Za-z0-9+/=_-]+$/;
function create(nativeOf){
 const failed=new Set(),cache=new Map();
 let availability=null;
 function native(){try{const n=nativeOf();return n&&typeof n.secretEncrypt==='function'&&typeof n.secretDecrypt==='function'?n:null;}catch{return null;}}
 function available(){
  if(availability!==null)return availability;
  const n=native();
  try{availability=!!n&&(typeof n.secretAvailable!=='function'||n.secretAvailable()===true);}catch{availability=false;}
  return availability;
 }
 const isEncrypted=v=>typeof v==='string'&&v.startsWith(PREFIX);
 // Encrypt for storage. Returns the plaintext unchanged when the system key
 // store is unavailable, so the connection keeps working as before.
 function protect(plain,label){
  if(!plain||isEncrypted(plain))return plain||'';
  if(cache.has(plain))return cache.get(plain);
  if(!available())return plain;
  try{
   const cipher=native().secretEncrypt(plain);
   if(typeof cipher!=='string'||!cipher||cipher.length>8192||!CIPHER_OK.test(cipher))throw Error('cipher');
   const stored=PREFIX+cipher;cache.set(plain,stored);cache.set(stored,plain);
   if(label)failed.delete(label);
   return stored;
  }catch{availability=false;return plain;}
 }
 // Decrypt a stored value. Legacy plaintext passes through (callers migrate
 // it). A value that cannot be decrypted reads as empty: the connection is
 // treated as not configured and can be set up again; nothing is deleted.
 function reveal(stored,label){
  if(!stored)return '';
  if(!isEncrypted(stored))return stored;
  if(cache.has(stored))return cache.get(stored);
  if(!available()){if(label)failed.add(label);return '';}
  try{
   const plain=native().secretDecrypt(stored.slice(PREFIX.length));
   if(typeof plain!=='string'||!plain)throw Error('plain');
   cache.set(stored,plain);cache.set(plain,stored);
   if(label)failed.delete(label);
   return plain;
  }catch{if(label)failed.add(label);return '';}
 }
 // Read a secret from web storage, migrating legacy plaintext in place:
 // the stored value is replaced by ciphertext before returning.
 function get(storage,key,label){
  let raw='';try{raw=storage.getItem(key)||'';}catch{return '';}
  if(!raw)return '';
  if(isEncrypted(raw))return reveal(raw,label);
  const stored=protect(raw,label);
  if(stored!==raw){try{storage.setItem(key,stored);}catch{/* keep working with the in-memory value */}}
  return raw;
 }
 function set(storage,key,plain,label){storage.setItem(key,protect(plain,label));}
 function status(){return {available:available(),failed:[...failed]};}
 function rememberLabel(){
  return available()
   ?'Recordar la clave en este dispositivo (cifrada con la clave del sistema)'
   :'Recordar la clave en este dispositivo (sin cifrar: el cifrado del sistema no está disponible)';
 }
 // Discreet Configuración notice; empty when everything is encrypted.
 function noticeHTML(esc){
  const e=typeof esc==='function'?esc:x=>String(x);
  if(failed.size)return `<div class="notice warning" role="status">No se pudo descifrar ${e([...failed].join(', '))} guardada en este dispositivo. Vuelve a configurar esa conexión para reactivarla; tu cartera no se ha modificado.</div>`;
  if(!available())return '<div class="notice" role="status">El cifrado del sistema no está disponible en este dispositivo, así que las claves de conexión se guardan sin cifrar, como hasta ahora.</div>';
  return '';
 }
 return {PREFIX,isEncrypted,available,protect,reveal,get,set,status,rememberLabel,noticeHTML};
}
const api=create(()=>root.BurtsaNative);
api.create=create;
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Secrets=api;
})(globalThis);
