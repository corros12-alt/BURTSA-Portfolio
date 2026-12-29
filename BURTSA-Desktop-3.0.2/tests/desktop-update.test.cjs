const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
// Regression (Kepa, 2026-12-29): on PC the update only downloaded a file and
// left him to double-click it. Load updates.js + updates-ui.js in browser
// order, in one shared context, with the desktop native bridge present, and
// drive check -> banner -> «Descargar e instalar actualización». Also cover
// the main-process installer: exact official URL revalidation, redirect
// hosts, SHA-256 verification and opening only the verified installer.
class Element{
 constructor(tag){this.tagName=tag;this.textContent='';this.children=[];this.handlers={};this.hidden=false;this.open=false;this.disabled=false;this.checked=false;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(){this.children=[];}
 addEventListener(event,fn){this.handlers[event]=fn;}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
const ids={};for(const id of ['updateBanner','updateBannerText','updateInstalled','updateBeta','updateCheck','updateStatus','updateMessage','updateDetails','updateOpen','updateBannerOpen','updateClose','updateLater','updateDialog'])ids[id]=new Element('div');
const exeName='BURTSA-Setup-3.2.0-Windows-x64.exe';
const exeUrl='https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.2.0-desktop.1/'+exeName;
const portableName='BURTSA-Portable-3.2.0-Windows-x64.7z';
const releases=[
 {tag_name:'v3.3.0-android.1',prerelease:true,draft:false,body:'android',published_at:'2026-12-29T10:00:00Z',assets:[{name:'BURTSA-Portfolio-3.3.0-android.apk',state:'uploaded',size:900000,browser_download_url:'https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.3.0-android.1/BURTSA-Portfolio-3.3.0-android.apk',digest:null}]},
 {tag_name:'v3.2.0-desktop.1',prerelease:true,draft:false,body:'novedades escritorio',published_at:'2026-12-29T10:00:00Z',assets:[
  {name:exeName,state:'uploaded',size:116000000,browser_download_url:exeUrl,digest:'sha256:'+'d'.repeat(64)},
  {name:portableName,state:'uploaded',size:104000000,browser_download_url:'https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.2.0-desktop.1/'+portableName,digest:null},
 ]},
];
let pendingTimer,prepared=0,failInstall=false;
const installs=[];
const window={
 fetch:async()=>new Response(JSON.stringify(releases),{headers:{'X-Burtsa-Status':'200'}}),
 BurtsaNative:{
  platform:'desktop',
  installUpdate:async(url,name,digest)=>{installs.push({url,name,digest});if(failInstall)throw Error('La huella SHA-256 del instalador descargado no coincide con la publicada en GitHub. Se ha descartado y no se ha abierto nada.');return 'installing';},
 },
};
const map=new Map();
const ctx=vm.createContext({window,document:{getElementById:id=>ids[id],createElement:tag=>new Element(tag)},localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)},AbortController,Response,setTimeout:(fn,delay)=>{if(delay===4500)pendingTimer=fn;return 1;},clearTimeout:()=>{},setInterval:()=>{},Date,JSON,console});
ctx.globalThis=ctx;window.window=window;
for(const f of ['updates.js','updates-ui.js']){
 vm.runInContext(fs.readFileSync('web/'+f,'utf8'),ctx,{filename:f});
 if(f==='updates.js')window.BurtsaUpdates=ctx.BurtsaUpdates;
}
assert.ok(window.BurtsaUpdateUI,'update UI exposed');
const findAll=tag=>{const out=[];const walk=n=>{for(const c of n.children||[]){if(c.tagName===tag)out.push(c);walk(c);}};walk(ids.updateDetails);return out;};
(async()=>{
 window.BurtsaUpdateUI.start({prepare:()=>{prepared++;return true;}});
 await pendingTimer();
 // The newer Android release is ignored; the desktop one is offered.
 assert.equal(ids.updateBanner.hidden,false);
 assert.match(ids.updateBannerText.textContent,/3\.2\.0/);
 ids.updateBannerOpen.onclick();
 assert.match(ids.updateStatus.textContent,/3\.2\.0-desktop\.1/);
 const install=findAll('button').find(b=>/Descargar e instalar actualización/.test(b.textContent));
 assert.ok(install,'in-app install button present, not just a download link');
 const portable=findAll('a').find(a=>a.textContent==='Descargar portable');
 assert.ok(portable,'portable stays a plain download');
 assert.ok(findAll('a').some(a=>a.textContent==='Ver Release en GitHub'),'release link kept as reference');
 await install.handlers.click();
 assert.equal(prepared,1,'local backup verified before downloading');
 assert.deepEqual(installs,[{url:exeUrl,name:exeName,digest:'d'.repeat(64)}]);
 assert.match(ids.updateMessage.textContent,/abierto automáticamente/);
 assert.match(ids.updateMessage.textContent,/SmartScreen/);
 assert.match(ids.updateMessage.textContent,/cerrar BURTSA/);
 failInstall=true;
 await findAll('button').find(b=>/Descargar e instalar/.test(b.textContent)).handlers.click();
 assert.match(ids.updateMessage.textContent,/no coincide/);
 assert.equal(ids.updateMessage.className,'notice warning');

 // Main-process installer: only the exact official installer is opened.
 const {validateInstaller,installUpdate}=require('../src/update-installer.cjs');
 assert.equal(validateInstaller(exeUrl,exeName,'D'.repeat(64)).digest,'d'.repeat(64));
 for(const [url,name] of [
  ['https://evil.example/corros12-alt/BURTSA-Portfolio/releases/download/v3.2.0-desktop.1/'+exeName,exeName],
  ['https://github.com/otro/BURTSA-Portfolio/releases/download/v3.2.0-desktop.1/'+exeName,exeName],
  ['https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.2.0-desktop.1/BURTSA-Setup-9.9.9-Windows-x64.exe','BURTSA-Setup-9.9.9-Windows-x64.exe'],
  [exeUrl,portableName],
  [exeUrl+'?x=1',exeName],
 ])assert.throws(()=>validateInstaller(url,name,''),/no válida/,url);
 const payload=Buffer.from('instalador de prueba');
 const digest=crypto.createHash('sha256').update(payload).digest('hex');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'burtsa-update-'));
 const opened=[];
 const fetchOk=async url=>{
  if(url===exeUrl)return new Response(null,{status:302,headers:{location:'https://release-assets.githubusercontent.com/github-production-release-asset/1?sig=x'}});
  return new Response(payload,{status:200});
 };
 assert.equal(await installUpdate({url:exeUrl,name:exeName,digest},{dir,fetchImpl:fetchOk,openPath:async p=>{opened.push(p);return '';}}),'installing');
 assert.deepEqual(opened,[path.join(dir,'actualizaciones',exeName)]);
 assert.deepEqual(fs.readFileSync(opened[0]),payload);
 // Digest mismatch: discarded, nothing opened.
 opened.length=0;
 await assert.rejects(installUpdate({url:exeUrl,name:exeName,digest:'0'.repeat(64)},{dir,fetchImpl:fetchOk,openPath:async p=>{opened.push(p);return '';}}),/no coincide/);
 assert.deepEqual(opened,[]);
 assert.equal(fs.existsSync(path.join(dir,'actualizaciones',exeName+'.part')),false);
 // Redirect off GitHub: stopped before downloading anything.
 await assert.rejects(installUpdate({url:exeUrl,name:exeName,digest},{dir,fetchImpl:async()=>new Response(null,{status:302,headers:{location:'https://evil.example/x.exe'}}),openPath:async p=>{opened.push(p);return '';}}),/salió de GitHub/);
 assert.deepEqual(opened,[]);
 fs.rmSync(dir,{recursive:true,force:true});
 console.log('Desktop update (browser-order scripts + main process): in-app installer download/verify/open, backup first, portable download, exact-URL and redirect validation, digest mismatch discarded passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
