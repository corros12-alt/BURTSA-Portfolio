'use strict';
// Kepa: Configuración order felt chaotic and Notificaciones de alertas was
// buried mid-page. Settings now opens with a top menu of sections
// (Cotizaciones, Conectar Google, Copias y Drive, Notificaciones de alertas,
// Datos y privacidad, Versión); only the active section shows, every card
// stays in the DOM and the connectors keep working.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync('web/'+f,'utf8');
const app=read('app.js'),css=read('style.css'),index=read('index.html');

// Wiring: menu action routed before the Drive mutation guard (tabs must work
// in read-only mode too), connectors still called on render, script order.
const actionAt=app.indexOf("if(a==='settingsSection')");
assert.ok(actionAt>0&&actionAt<app.indexOf('if(!driveAllowsAction(a))'),'settings tabs switch before the Drive guard');
assert.match(app,/connectSettingsMenu\(\);connectSettings\(\);connectGoogleSettings\(\);connectNotifications\(\)/,'all settings connectors run on render');
assert.ok(index.indexOf('setup-wizard.js')<index.indexOf('app.js'),'browser script order kept');
// Mobile: the menu scrolls horizontally instead of overflowing.
assert.match(css,/\.settings-menu\{[^}]*overflow-x:auto/,'settings menu scrolls horizontally');
assert.match(css,/\.settings-tab\{[^}]*white-space:nowrap/,'tabs do not wrap or crush');
assert.match(css,/@media\(max-width:720px\)\{\.settings-menu\{top:63px/,'sticky offset matches the mobile topbar');
assert.match(css,/\.settings-tab\.active\{/,'active tab is marked');

// Browser order in one shared context, as index.html loads them (app.js last:
// only its settings block is extracted, the rest needs the full DOM).
const storageOf=()=>{const map=new Map();return{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};
const settingsEl={innerHTML:''};
const menuEl={listeners:{},addEventListener(type,fn){this.listeners[type]=fn;}};
const formEl=()=>({onsubmit:null,querySelector:()=>null});
const marketForm=formEl(),googleForm=formEl();
const notifyToggle={listeners:{},addEventListener(type,fn){this.listeners[type]=fn;}};
// Fake tabs/panels mirroring what renderSettings emits, for showSettingsSection.
const sectionIds=['cotizaciones','google','copias','notificaciones','datos','version'];
const tabs=sectionIds.map(id=>({dataset:{id},tabIndex:id==='cotizaciones'?0:-1,focused:false,attrs:{},
 classList:{_set:new Set(id==='cotizaciones'?['active']:[]),toggle(name,on){on?this._set.add(name):this._set.delete(name);},contains(name){return this._set.has(name);}},
 setAttribute(name,value){this.attrs[name]=value;},focus(){this.focused=true;}}));
const panels=sectionIds.map(id=>({dataset:{settingsSection:id},hidden:id!=='cotizaciones'}));
const ctx=vm.createContext({console,crypto,URL,TextEncoder,TextDecoder,btoa,atob,
 localStorage:storageOf(),sessionStorage:storageOf(),
 state:{mode:'real'},
 esc:v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 btn:(label,action,style='ghost',other='')=>`<button class="button ${style}" data-action="${action}" ${other}>${label}</button>`,
 pageHead:(title,desc)=>`<div class="page-head"><h1>${title}</h1><p>${desc}</p></div>`,
 $:s=>s==='#settings'?settingsEl:s==='.settings-menu'?menuEl:s==='#marketSettingsForm'?marketForm
   :s==='#googleForm'?googleForm:s==='#notifyToggle'?notifyToggle:null,
 $$:s=>s==='.settings-tab'?tabs:s==='.settings-section'?panels:[],
 toast(){},marketTime:v=>String(v)});
ctx.globalThis=ctx;
for(const f of ['secrets.js','notifications.js','model.js','market.js','market-ui.js','catalog.js',
 'google.js','google-ui.js','extras-ui.js','backup.js','qrcode.js','backup-ui.js','alerts-ui.js','setup-wizard.js'])
 vm.runInContext(read(f),ctx,{filename:f});
const block=app.slice(app.indexOf('// Configuración: menú superior'),app.indexOf('function render(){'));
assert.ok(block.includes('function renderSettings()'),'settings block extracted from app.js');
vm.runInContext(block,ctx,{filename:'app.js (settings)'});
const run=s=>vm.runInContext(s,ctx);

// Default render: top menu first, Cotizaciones active, the rest hidden, and
// every previous card still present exactly once.
run('renderSettings()');
const html=settingsEl.innerHTML;
assert.ok(html.indexOf('settings-menu')<html.indexOf('Fuente de cotizaciones'),'menu sits above the cards');
const labels=['Cotizaciones','Conectar Google','Copias y Drive','Notificaciones de alertas','Datos y privacidad','Versión'];
let last=-1;
for(const label of labels){const at=html.indexOf('>'+label+'</button>');assert.ok(at>last,'menu order: '+label);last=at;}
assert.equal((html.match(/role="tab"/g)||[]).length,6,'six tabs');
assert.match(html,/id="settingsTab-cotizaciones"[^>]*aria-selected="true"/,'Cotizaciones selected by default');
assert.equal((html.match(/aria-selected="false"/g)||[]).length,5,'other tabs unselected');
for(const id of sectionIds){
 const panel=new RegExp('id="settingsPanel-'+id+'"[^>]*'+(id==='cotizaciones'?'(?! hidden)':' hidden'));
 assert.match(html,panel,'panel '+id+(id==='cotizaciones'?' visible':' hidden'));
 assert.ok(html.includes('aria-controls="settingsPanel-'+id+'"'),'tab controls panel '+id);
}
for(const card of ['Fuente de cotizaciones','Conectar Google Finance','EODHD · respaldo de Google Finance',
 'Moneda y mercado','Asistente de conexión con Google','Copias de seguridad automáticas',
 'Notificaciones de alertas','Datos y privacidad','Modo de trabajo','Versión 3.1.4',
 'Descargar copia JSON','Importar copia JSON','Importar Excel / CSV','Abrir carpeta de datos',
 'Cerrar BURTSA','Vaciar cartera personal','Buscar actualizaciones','id="notifyToggle"',
 'id="googleForm"','id="marketSettingsForm"','id="backupCard"'])
 assert.ok(html.includes(card),'card/button kept: '+card);
// Cards live in their own section, not loose in one long grid.
const panelOf=id=>html.slice(html.indexOf('id="settingsPanel-'+id+'"'),html.indexOf('id="settingsPanel-',html.indexOf('id="settingsPanel-'+id+'"')+10)>0?html.indexOf('id="settingsPanel-',html.indexOf('id="settingsPanel-'+id+'"')+10):undefined);
assert.ok(panelOf('notificaciones').includes('id="notifyToggle"'),'notifications card in its section');
assert.ok(!panelOf('cotizaciones').includes('Notificaciones de alertas'),'notifications no longer buried in Cotizaciones');
assert.ok(panelOf('google').includes('Asistente de conexión con Google'),'wizard in Conectar Google');
assert.ok(panelOf('copias').includes('id="backupCard"'),'backup card in Copias y Drive');
assert.ok(panelOf('datos').includes('Modo de trabajo'),'mode card in Datos');
assert.ok(panelOf('version').includes('Buscar actualizaciones'),'updates in Versión');

// Connectors still attach after the reorganisation.
run('connectSettingsMenu();connectSettings();connectGoogleSettings();connectNotifications()');
assert.equal(typeof menuEl.listeners.keydown,'function','menu keyboard handler connected');
assert.equal(typeof marketForm.onsubmit,'function','EODHD settings form connected');
assert.equal(typeof googleForm.onsubmit,'function','Google settings form connected');
assert.equal(typeof notifyToggle.listeners.change,'function','notifications toggle connected');

// Switching: one click to Notificaciones, active marks move, unknown id is a
// no-op, and the choice survives a re-render (provider change, permission…).
assert.equal(run("showSettingsSection('notificaciones')"),true);
assert.equal(panels.find(p=>p.dataset.settingsSection==='notificaciones').hidden,false,'notifications panel shown');
assert.equal(panels.find(p=>p.dataset.settingsSection==='cotizaciones').hidden,true,'quotes panel hidden');
const notifyTab=tabs.find(t=>t.dataset.id==='notificaciones');
assert.ok(notifyTab.classList.contains('active')&&notifyTab.attrs['aria-selected']==='true'&&notifyTab.tabIndex===0,'notifications tab marked active');
assert.ok(!tabs[0].classList.contains('active')&&tabs[0].tabIndex===-1,'previous tab unmarked');
assert.equal(run("showSettingsSection('no-existe')"),false,'unknown section rejected');
assert.equal(panels.find(p=>p.dataset.settingsSection==='notificaciones').hidden,false,'still on notifications');
run('renderSettings()');
assert.match(settingsEl.innerHTML,/id="settingsTab-notificaciones"[^>]*aria-selected="true"/,'re-render keeps the chosen section');
assert.match(settingsEl.innerHTML,/id="settingsPanel-notificaciones"(?! hidden)/,'re-render keeps notifications visible');

// Keyboard: arrows move between tabs and focus follows; Home/End jump.
let prevented=false;
menuEl.listeners.keydown({key:'ArrowRight',preventDefault(){prevented=true;}});
assert.ok(prevented,'arrow key handled');
assert.equal(panels.find(p=>p.dataset.settingsSection==='datos').hidden,false,'ArrowRight moves to Datos');
assert.ok(tabs.find(t=>t.dataset.id==='datos').focused,'focus follows the tab');
menuEl.listeners.keydown({key:'Home',preventDefault(){}});
assert.equal(panels.find(p=>p.dataset.settingsSection==='cotizaciones').hidden,false,'Home jumps to Cotizaciones');
menuEl.listeners.keydown({key:'ArrowLeft',preventDefault(){}});
assert.equal(panels.find(p=>p.dataset.settingsSection==='version').hidden,false,'ArrowLeft wraps to Versión');

// Provider variants keep their cards: EODHD-only and manual.
run("G.select('eodhd');settingsSection='cotizaciones';renderSettings()");
assert.ok(settingsEl.innerHTML.includes('Conexión de cotizaciones'),'EODHD card when EODHD is the provider');
assert.ok(!settingsEl.innerHTML.includes('id="googleForm"'),'no Google form under EODHD');
run("G.select('manual');renderSettings()");
assert.ok(settingsEl.innerHTML.includes('Fuente de cotizaciones'),'provider picker under manual');
assert.ok(!settingsEl.innerHTML.includes('id="marketSettingsForm"'),'no EODHD form under manual');
assert.ok(settingsEl.innerHTML.includes('Notificaciones de alertas'),'notifications reachable under every provider');

console.log('Settings menu: top tab bar in order, only the active section visible, every card and connector preserved, one-click notifications, keyboard navigation, provider variants and mobile scroll passed.');
