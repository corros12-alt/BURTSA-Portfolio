import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

// Defaults: automatic refresh on, Google every 15 min, EODHD daily.
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
globalThis.sessionStorage=globalThis.localStorage;
globalThis.Burtsa={validTicker:()=>true,validDate:()=>true};
const G=(await import('../web/google.js')).default||globalThis.GoogleQuotes;
const Market=(await import('../web/market.js')).default||globalThis.Market;
assert.equal(G.settings().auto,true);
assert.equal(G.settings().interval,15);
assert.equal(Market.readSettings().auto,true);
assert.equal(Market.readSettings().interval,1440);
assert.equal(Market.readSettings().budget,20);
// Explicit opt-out is respected.
store.set('burtsa.google.settings.v21',JSON.stringify({auto:false,interval:5,lastAttempt:123,lastSuccess:456}));
assert.equal(G.settings().auto,false);
assert.equal(G.settings().lastSuccess,456);
store.set('burtsa.market.settings.v2',JSON.stringify({auto:false,interval:60,budget:5,lastSuccess:789}));
assert.equal(Market.readSettings().auto,false);
assert.equal(Market.readSettings().lastSuccess,789);

// Scheduler behaviour with stubbed UI globals.
const source=await readFile(new URL('../web/google-ui.js',import.meta.url),'utf8');
let provider='google',mode='real',hidden=false,connected=true,key='k',conflict=null,driveOk=true;
let googleSettings={auto:true,interval:15,lastAttempt:0,lastSuccess:0};
let marketSettings={auto:true,interval:1440,budget:20,lastAttempt:0,lastSuccess:0};
let used=0,refreshes=0,toasts=[],result={updated:1,local:0,skipped:0,failed:0};
const context=vm.createContext({
 GoogleQuotes:{provider:()=>provider,settings:()=>googleSettings,connectionState:()=>connected?'configured':'new',endpointOK:()=>true,tokenOK:()=>true,token:()=>'a'.repeat(64)},
 Market:{readSettings:()=>marketSettings,getKey:()=>key,usage:()=>({count:used})},
 state:{get mode(){return mode;},real:{},demo:{}},
 M:{trackedAssets:()=>[{}]},
 data:()=>({}),driveWritable:()=>driveOk,
 get backupConflictInfo(){return conflict;},
 document:{get hidden(){return hidden;}},
 $:()=>null,refreshBusy:false,marketRunMessage:'',marketErrors:{},
 render(){},renderMarketHeader(){},toast:(m,e)=>toasts.push([m,e]),marketTime:x=>String(x),
 esc:x=>String(x),btn:()=>'',num:{format:x=>x},date:x=>x,unit:x=>x,percent:x=>x,
 Catalog:{},alertActive:()=>false,view:'dashboard'
});
vm.runInContext(source,context);
// Stub the actual refresh after load (refreshMarket is a function declaration).
vm.runInContext(`refreshMarket=async()=>{globalThis.__refreshes=(globalThis.__refreshes||0)+1;return globalThis.__result;}`,context);
const tick=async(startup=false)=>{context.__result=result;const before=context.__refreshes||0;await vm.runInContext(`tickMarket(${startup})`,context);return (context.__refreshes||0)-before;};

// Startup: refreshes once when due.
assert.equal(await tick(true),1);
// Periodic: not again before the Google interval elapses.
googleSettings.lastAttempt=Date.now();
assert.equal(await tick(),0);
// Periodic: due after 15 minutes.
googleSettings.lastAttempt=Date.now()-16*60000;
assert.equal(await tick(),1);
// Hidden window pauses; visible again resumes when due.
googleSettings.lastAttempt=Date.now()-16*60000;hidden=true;
assert.equal(await tick(),0);
hidden=false;
assert.equal(await tick(),1);
// Demo never refreshes.
mode='demo';googleSettings.lastAttempt=0;
assert.equal(await tick(true),0);
mode='real';
// Auto disabled never refreshes.
googleSettings.auto=false;
assert.equal(await tick(true),0);
googleSettings.auto=true;
// Unresolved Drive conflict pauses automatic refresh.
conflict={createdAt:'2026-12-21T10:00:00Z'};googleSettings.lastAttempt=0;
assert.equal(await tick(true),0);
conflict=null;
// Error: one discreet toast per failure streak, retry next cycle.
result={updated:0,local:0,skipped:1,failed:1};googleSettings.lastAttempt=0;
assert.equal(await tick(true),1);
assert.equal(toasts.length,1);
googleSettings.lastAttempt=Date.now()-16*60000;
assert.equal(await tick(),1);
assert.equal(toasts.length,1);
// Success clears the streak; a later failure warns once again.
result={updated:1,local:0,skipped:0,failed:0};googleSettings.lastAttempt=Date.now()-16*60000;
assert.equal(await tick(),1);
result={updated:0,local:0,skipped:1,failed:1};googleSettings.lastAttempt=Date.now()-16*60000;
assert.equal(await tick(),1);
assert.equal(toasts.length,2);
// EODHD: only when its (daily by default) interval elapsed and budget remains.
provider='eodhd';result={updated:1,local:0,skipped:0,failed:0};
marketSettings.lastAttempt=Date.now()-60*60000;
assert.equal(await tick(true),0);
marketSettings.lastAttempt=Date.now()-1441*60000;used=20;
assert.equal(await tick(true),0);
used=3;
assert.equal(await tick(true),1);
// Manual provider never refreshes automatically.
provider='manual';
assert.equal(await tick(true),0);
console.log('Automatic quotes: defaults on, startup + cadence per provider, visibility pause/resume, demo/conflict/manual guards, EODHD budget, single discreet error toast.');
