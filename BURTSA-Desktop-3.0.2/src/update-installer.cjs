'use strict';
/* Desktop self-update: download the exact official Windows installer from
   BURTSA's GitHub releases, verify its SHA-256 against the digest GitHub
   publishes (when present) and open it so the user does not have to find
   the downloaded file and double-click it. Nothing else is ever executed:
   the URL, file name and version are revalidated here in the main process,
   redirects may only land on GitHub's own download hosts, and a digest
   mismatch discards the download without opening anything. Windows may
   still ask for confirmation (SmartScreen / UAC): that is the system's. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const MAX_BYTES=512*1024*1024;
const REDIRECT_HOSTS=new Set(['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com']);
function validateInstaller(url,name,digest){
 if(typeof url!=='string'||typeof name!=='string')throw Error('Actualización no válida.');
 const m=/^BURTSA-Setup-(\d+\.\d+\.\d+)-Windows-x64\.exe$/.exec(name);
 if(!m)throw Error('Actualización no válida: no es el instalador oficial de BURTSA.');
 let u;try{u=new URL(url);}catch{throw Error('Actualización no válida.');}
 const expected='/corros12-alt/BURTSA-Portfolio/releases/download/v'+m[1];
 if(u.protocol!=='https:'||u.hostname!=='github.com'||u.username||u.password||u.port||u.search||u.hash
   ||!(u.pathname===expected+'/'+name||new RegExp('^'+expected.replace(/\./g,'\\.')+'-desktop\\.\\d+/'+name.replace(/\./g,'\\.')+'$').test(u.pathname)))
  throw Error('Actualización no válida: la descarga no procede de la release oficial de BURTSA.');
 let clean='';
 if(digest!==undefined&&digest!==null&&digest!==''){
  if(typeof digest!=='string'||!/^[0-9a-f]{64}$/i.test(digest))throw Error('Actualización no válida: huella no reconocida.');
  clean=digest.toLowerCase();
 }
 return {url:u.href,name,digest:clean};
}
async function download(url,fetchImpl){
 let current=url;
 for(let hop=0;hop<=5;hop++){
  const r=await fetchImpl(current,{redirect:'manual',headers:{'User-Agent':'BURTSA-Portfolio-Update'}});
  if(r.status>=300&&r.status<400){
   const location=r.headers.get('location');
   if(!location)throw Error('No se pudo descargar la actualización.');
   let next;try{next=new URL(location,current);}catch{throw Error('No se pudo descargar la actualización.');}
   if(next.protocol!=='https:'||!REDIRECT_HOSTS.has(next.hostname))throw Error('La descarga de la actualización salió de GitHub y se ha detenido.');
   current=next.href;continue;
  }
  if(!r.ok||!r.body)throw Error('No se pudo descargar la actualización. Comprueba Internet e inténtalo de nuevo.');
  return r;
 }
 throw Error('No se pudo descargar la actualización.');
}
async function installUpdate(input,deps){
 const {url,name,digest}=validateInstaller(input?.url,input?.name,input?.digest);
 const fetchImpl=deps.fetchImpl||globalThis.fetch;
 const dir=path.join(deps.dir,'actualizaciones');
 fs.mkdirSync(dir,{recursive:true});
 const target=path.join(dir,name),partial=target+'.part';
 const hash=crypto.createHash('sha256');
 let bytes=0;
 try{
  const r=await download(url,fetchImpl);
  const out=fs.createWriteStream(partial);
  try{
   for await(const chunk of r.body){
    const buf=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
    bytes+=buf.length;
    if(bytes>MAX_BYTES)throw Error('La actualización descargada es demasiado grande y se ha descartado.');
    hash.update(buf);
    if(!out.write(buf))await new Promise(resolve=>out.once('drain',resolve));
   }
  }finally{out.end();}
  await new Promise((resolve,reject)=>{out.once('finish',resolve);out.once('error',reject);});
  if(!bytes)throw Error('La actualización descargada está vacía y se ha descartado.');
  const actual=hash.digest('hex');
  if(digest&&actual!==digest)throw Error('La huella SHA-256 del instalador descargado no coincide con la publicada en GitHub. Se ha descartado y no se ha abierto nada.');
  fs.renameSync(partial,target);
 }catch(err){
  try{fs.unlinkSync(partial);}catch{}
  throw err;
 }
 const error=await deps.openPath(target);
 if(error)throw Error('El instalador se descargó y verificó, pero Windows no pudo abrirlo automáticamente. Está en la carpeta de datos de BURTSA, en «actualizaciones».');
 return 'installing';
}
module.exports={validateInstaller,installUpdate,MAX_BYTES};
