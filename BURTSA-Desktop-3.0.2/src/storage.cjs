'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const MAX=16_000_000;
function validate(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>MAX)throw Error('Archivo de cartera demasiado grande o no válido.');
 const book=JSON.parse(raw);
 if(!book||!['real','demo'].includes(book.mode)||!Array.isArray(book.real?.purchases)||!Array.isArray(book.demo?.purchases))throw Error('Archivo de cartera no válido.');
 return book;
}
function makeStorage(dir){
 fs.mkdirSync(dir,{recursive:true});
 const file=path.join(dir,'cartera.json'),migration=path.join(dir,'cartera-premigracion-3.0.0.json');
 let blocked=false;
 function read(){
  try{const st=fs.statSync(file);if(st.size>MAX)throw Error('Archivo demasiado grande.');const raw=fs.readFileSync(file,'utf8');validate(raw);return raw;}
  catch(e){if(e.code==='ENOENT')return null;blocked=true;throw e;}
 }
 function atomic(dest,raw){
  validate(raw);
  const tmp=path.join(dir,'.cartera-'+crypto.randomUUID()+'.tmp');
  let fd;
  try{fd=fs.openSync(tmp,'wx',0o600);fs.writeFileSync(fd,raw,'utf8');fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;fs.renameSync(tmp,dest);}
  finally{if(fd!==undefined)fs.closeSync(fd);try{fs.unlinkSync(tmp);}catch{}}
 }
 function load(){
  if(blocked)throw Error('La cartera requiere recuperación manual.');
  const raw=read();
  if(raw!==null&&!fs.existsSync(migration)){
   atomic(migration,raw);
   if(fs.readFileSync(migration,'utf8')!==raw)throw Error('No se pudo verificar la copia previa.');
  }
  return raw;
 }
 function save(raw){
  if(blocked)throw Error('La cartera no se puede sobrescribir.');
  // A malformed or unreadable existing file must never be replaced.
  load();atomic(file,raw);
 }
 function backupForUpdate(){
  if(blocked)throw Error('La cartera no está disponible.');
  const raw=load();if(raw===null)throw Error('No hay cartera guardada.');
  const dest=path.join(dir,'cartera-preactualizacion-3.0.4.json');
  atomic(dest,raw);if(fs.readFileSync(dest,'utf8')!==raw)throw Error('No se pudo verificar la copia.');
 }
 return {load,save,backupForUpdate};
}
module.exports={makeStorage,validate};
