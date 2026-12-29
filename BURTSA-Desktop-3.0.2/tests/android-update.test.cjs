const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
// Regression (Kepa, 2026-12-29): on Android the update dialog only sent the
// user to the GitHub releases page. Load updates.js + updates-ui.js in
// browser order, in one shared context, with the Android native bridge
// present, and drive the whole in-app flow: check -> banner -> download and
// install from inside the app, including the unknown-sources permission step.
class Element{
 constructor(tag){this.tagName=tag;this.textContent='';this.children=[];this.handlers={};this.hidden=false;this.open=false;this.disabled=false;this.checked=false;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(){this.children=[];}
 addEventListener(event,fn){this.handlers[event]=fn;}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
const ids={};for(const id of ['updateBanner','updateBannerText','updateInstalled','updateBeta','updateCheck','updateStatus','updateMessage','updateDetails','updateOpen','updateBannerOpen','updateClose','updateLater','updateDialog'])ids[id]=new Element('div');
const apkName='BURTSA-Portfolio-3.2.0-android.apk';
const apkUrl='https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.2.0-android.1/'+apkName;
const releases=[
 {tag_name:'v3.3.0-desktop.1',prerelease:true,draft:false,body:'windows',published_at:'2026-12-29T10:00:00Z',assets:[{name:'BURTSA-Setup-3.3.0-Windows-x64.exe',state:'uploaded',size:1000,browser_download_url:'https://github.com/corros12-alt/BURTSA-Portfolio/releases/download/v3.3.0-desktop.1/BURTSA-Setup-3.3.0-Windows-x64.exe',digest:null}]},
 {tag_name:'v3.2.0-android.1',prerelease:true,draft:false,body:'novedades android',published_at:'2026-12-29T10:00:00Z',assets:[{name:apkName,state:'uploaded',size:900000,browser_download_url:apkUrl,digest:'sha256:'+'c'.repeat(64)}]},
];
let pendingTimer,prepared=0,settingsOpened=0;
const installs=[];
const window={
 fetch:async()=>new Response(JSON.stringify(releases),{headers:{'X-Burtsa-Status':'200'}}),
 BurtsaNative:{
  platform:'android',
  versionName:()=>'3.1.2-android.1',
  installUpdate:async(url,name,digest)=>{installs.push({url,name,digest});return installs.length===1?'needs-permission':'installing';},
  openInstallSettings:()=>{settingsOpened++;},
 },
};
const map=new Map();
const ctx=vm.createContext({window,document:{getElementById:id=>ids[id],createElement:tag=>new Element(tag)},localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)},AbortController,Response,setTimeout:(fn,delay)=>{if(delay===4500)pendingTimer=fn;return 1;},clearTimeout:()=>{},setInterval:()=>{},Date,JSON,console});
ctx.globalThis=ctx;window.window=window;
// updates.js exposes BurtsaUpdates on globalThis; updates-ui.js reads it from window.
for(const f of ['updates.js','updates-ui.js']){
 vm.runInContext(fs.readFileSync('web/'+f,'utf8'),ctx,{filename:f});
 if(f==='updates.js')window.BurtsaUpdates=ctx.BurtsaUpdates;
}
assert.ok(window.BurtsaUpdates,'updates exposed');
assert.ok(window.BurtsaUpdateUI,'update UI exposed');
const findButtons=()=>{const out=[];const walk=n=>{for(const c of n.children||[]){if(c.tagName==='button')out.push(c);walk(c);}};walk(ids.updateDetails);return out;};
(async()=>{
 window.BurtsaUpdateUI.start({prepare:()=>{prepared++;return true;}});
 assert.equal(ids.updateInstalled.textContent,'3.1.2-android.1');
 await pendingTimer();
 // The newer Windows release is ignored; the Android one is offered.
 assert.equal(ids.updateBanner.hidden,false);
 assert.match(ids.updateBannerText.textContent,/3\.2\.0/);
 ids.updateBannerOpen.onclick();
 assert.equal(ids.updateDialog.open,true);
 assert.match(ids.updateStatus.textContent,/3\.2\.0-android\.1/);
 let buttons=findButtons();
 const install=buttons.find(b=>/Descargar e instalar/.test(b.textContent));
 assert.ok(install,'in-app install button present, not a GitHub link');
 await install.handlers.click();
 assert.equal(prepared,1,'local backup verified before downloading');
 assert.deepEqual(installs,[{url:apkUrl,name:apkName,digest:'c'.repeat(64)}]);
 assert.match(ids.updateMessage.textContent,/Permitir desde esta fuente/);
 buttons=findButtons();
 const settings=buttons.find(b=>/Permitir instalar desde BURTSA/.test(b.textContent));
 assert.ok(settings,'unknown-sources settings button present');
 settings.handlers.click();assert.equal(settingsOpened,1);
 const retry=findButtons().find(b=>b.textContent==='Instalar actualización');
 assert.ok(retry,'retry install button present after permission step');
 await retry.handlers.click();
 assert.equal(installs.length,2);
 assert.match(ids.updateMessage.textContent,/confirmar la instalación/);
 console.log('Android update UI (browser-order scripts): Android-only release selection, in-app APK download/install, backup first, unknown-sources permission step passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
