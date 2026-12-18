const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const U=require('../web/updates.js');
class Element{
 constructor(tag){this.tagName=tag;this.textContent='';this.children=[];this.handlers={};this.hidden=false;this.open=false;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(){this.children=[];}
 addEventListener(event,fn){this.handlers[event]=fn;}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
const ids={};for(const id of ['updateBanner','updateBannerText','updateInstalled','updateBeta','updateCheck','updateStatus','updateMessage','updateDetails','updateOpen','updateBannerOpen','updateClose','updateLater','updateDialog'])ids[id]=new Element('div');
const release={tag:'v2.19.0-desktop.1',number:'2.19.0',prerelease:true,notes:'<script>test</script>',url:U.BASE+'/tag/v2.19.0-desktop.1',installer:{name:'installer.exe',url:U.BASE+'/download/v2.19.0-desktop.1/BURTSA-Setup-2.19.0-Windows-x64.exe',digest:null}};
let pendingTimer,backupFails=true,prepared=0;
const map=new Map();
const window={BurtsaUpdates:{...U,check:async(_,beta)=>beta?release:null},fetch:()=>{}};
vm.runInNewContext(fs.readFileSync('web/updates-ui.js','utf8'),{window,document:{getElementById:id=>ids[id],createElement:tag=>new Element(tag)},localStorage:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)},AbortController,setTimeout:(fn,delay)=>{if(delay===4500)pendingTimer=fn;return 1;},clearTimeout:()=>{},setInterval:()=>{},Date,JSON});
(async()=>{
 window.BurtsaUpdateUI.start({prepare:()=>{prepared++;if(backupFails)throw Error('No se pudo verificar la copia local previa.');return true;}});
 assert.equal(ids.updateBanner.hidden,true);
 await pendingTimer();assert.equal(ids.updateBanner.hidden,false);
 ids.updateBannerOpen.onclick();assert.equal(ids.updateDialog.open,true);
 assert.match(ids.updateStatus.textContent,/2\.19\.0/);
 assert.equal(ids.updateDetails.children[1].textContent,release.notes);
 const actions=ids.updateDetails.children.find(x=>x.className==='update-actions');
 const a=actions.children[0];assert.equal(a.href,release.installer.url);
 let prevented=false;
 a.handlers.click({preventDefault(){prevented=true;}});
 assert.equal(prevented,true);assert.match(ids.updateMessage.textContent,/No se pudo verificar/);
 backupFails=false;prevented=false;
 a.handlers.click({preventDefault(){prevented=true;}});
 assert.equal(prevented,false);assert.equal(prepared,2);assert.match(ids.updateMessage.textContent,/Copia local verificada/);
 ids.updateClose.onclick();ids.updateLater.onclick();assert.equal(ids.updateBanner.hidden,true);
 ids.updateOpen.onclick();assert.equal(ids.updateDialog.open,true);
 ids.updateBeta.onchange({target:{checked:false}});await new Promise(r=>setImmediate(r));
 assert.equal(ids.updateDetails.children.length,0);assert.match(ids.updateStatus.textContent,/No se encontraron/);
 console.log('Update UI (DOM fixture): notice, version, literal notes, blocked download on failed backup, successful preparation, snooze, beta preference passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
