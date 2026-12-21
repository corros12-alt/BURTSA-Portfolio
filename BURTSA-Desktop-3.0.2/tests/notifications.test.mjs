import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const Notifications=require('../web/notifications.js');
const Model=require('../web/model.js');

const storageOf=map=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)});
// Fake native bridge with the Electron/Android contract.
function fakeNative(status='granted'){
 const calls={notify:[],request:0};
 return {calls,
  notificationStatus:()=>status,
  requestNotifications(){calls.request++;return status;},
  notifyAlerts(title,body,tag){calls.notify.push({title,body,tag});return true;}
 };
}
const hit=(id,ticker,price,detectedAt='2026-12-21T10:00:00.000Z')=>({id,ticker,currency:'EUR',direction:'above',target:10,status:'triggered',hit:{price,date:'2026-12-21',detectedAt}});
const describe=a=>a.ticker+' alcanzó '+a.hit.price+' €';

// Off by default: nothing is notified and no permission is requested.
{
 const map=new Map(),native=fakeNative('prompt');
 const n=Notifications.create(()=>native,()=>storageOf(map));
 assert.equal(n.enabled(),false);
 assert.deepEqual(n.notifyHits([hit('a1','BBVA.MC',10.5)],describe),{shown:false,reason:'disabled',count:0});
 assert.equal(native.calls.notify.length,0);
 assert.equal(native.calls.request,0);
}

// Enabling requests the permission only when it is still prompt.
{
 const map=new Map(),native=fakeNative('prompt');
 const n=Notifications.create(()=>native,()=>storageOf(map));
 assert.equal(n.setEnabled(true),'prompt');
 assert.equal(n.enabled(),true);
 assert.equal(map.get(Notifications.KEY),'1');
 assert.equal(native.calls.request,1);
 // Still prompt: no notification is shown.
 assert.equal(n.notifyHits([hit('a1','BBVA.MC',10.5)],describe).reason,'prompt');
 assert.equal(native.calls.notify.length,0);
 // Turning off and on again does not re-request once granted.
 const granted=fakeNative('granted');
 const n2=Notifications.create(()=>granted,()=>storageOf(map));
 n2.setEnabled(false);n2.setEnabled(true);
 assert.equal(granted.calls.request,0);
}

// Denied or unavailable: enabled but never shown, test also blocked.
for(const status of ['denied','unavailable']){
 const map=new Map(),native=fakeNative(status);
 const n=Notifications.create(()=>native,()=>storageOf(map));
 n.setEnabled(true);
 assert.equal(n.notifyHits([hit('a1','BBVA.MC',10.5)],describe).reason,status);
 assert.equal(n.test(),false);
 assert.equal(native.calls.notify.length,0);
}
// No native bridge at all (plain browser): unavailable, no crash.
{
 const map=new Map();
 const n=Notifications.create(()=>null,()=>storageOf(map));
 assert.equal(n.status(),'unavailable');
 n.setEnabled(true);
 assert.equal(n.notifyHits([hit('a1','BBVA.MC',10.5)],describe).shown,false);
}

// Single alert: one notification with its line; never repeated in session.
{
 const map=new Map(),native=fakeNative('granted');
 const n=Notifications.create(()=>native,()=>storageOf(map));
 n.setEnabled(true);
 const h=hit('a1','BBVA.MC',10.5);
 assert.deepEqual(n.notifyHits([h],describe),{shown:true,reason:'shown',count:1});
 assert.equal(native.calls.notify.length,1);
 assert.equal(native.calls.notify[0].title,'Alerta de precio alcanzada');
 assert.match(native.calls.notify[0].body,/BBVA\.MC alcanzó 10\.5/);
 assert.equal(native.calls.notify[0].tag,'burtsa-alerts');
 // Same alert on later refreshes: no repeat.
 assert.equal(n.notifyHits([h],describe).reason,'duplicate');
 assert.equal(native.calls.notify.length,1);
 // Rearmed and triggered again later is a new notification.
 const again=hit('a1','BBVA.MC',11,'2026-12-22T10:00:00.000Z');
 assert.equal(n.notifyHits([again],describe).shown,true);
 assert.equal(native.calls.notify.length,2);
}

// Several at once: grouped into a single notification, capped lines.
{
 const map=new Map(),native=fakeNative('granted');
 const n=Notifications.create(()=>native,()=>storageOf(map));
 n.setEnabled(true);
 const hits=['A','B','C','D','E','F'].map((t,i)=>hit('a'+i,t+'.MC',10+i));
 assert.deepEqual(n.notifyHits(hits,describe),{shown:true,reason:'shown',count:6});
 assert.equal(native.calls.notify.length,1);
 assert.equal(native.calls.notify[0].title,'6 alertas de precio alcanzadas');
 assert.match(native.calls.notify[0].body,/A\.MC/);
 assert.match(native.calls.notify[0].body,/Y 2 más\./);
 assert.ok(!native.calls.notify[0].body.includes('F.MC'));
}

// Native failure does not mark alerts as notified, so a retry can show.
{
 const map=new Map();let fail=true;const shown=[];
 const native={notificationStatus:()=>'granted',requestNotifications:()=>'granted',
  notifyAlerts(t,b,tag){if(fail)throw Error('boom');shown.push({t,b,tag});return true;}};
 const n=Notifications.create(()=>native,()=>storageOf(map));
 n.setEnabled(true);
 const h=hit('a1','BBVA.MC',10.5);
 assert.equal(n.notifyHits([h],describe).reason,'failed');
 fail=false;
 assert.equal(n.notifyHits([h],describe).shown,true);
 assert.equal(shown.length,1);
}

// End to end with evaluateAlerts: single-use trigger, no repeat while the
// price stays beyond the target on later refreshes.
{
 const map=new Map(),native=fakeNative('granted');
 const n=Notifications.create(()=>native,()=>storageOf(map));
 n.setEnabled(true);
 const base=Model.normalize({version:1,purchases:[{id:'p1',ticker:'BBVA.MC',name:'BBVA',isin:'',type:'Acción',date:'2026-01-05',broker:'',qty:10,price:9,fee:0}],
  sales:[],splits:[],dividends:[],dividendEvents:[],history:[],quotes:{'BBVA.MC':{price:9.5,date:'2026-12-20'}},nativeQuotes:{},fxRates:{},marketLinks:{},googleLinks:{},
  alerts:[{id:'a1',ticker:'BBVA.MC',currency:'EUR',direction:'above',target:10,status:'armed'}]});
 const next=structuredClone(base);next.quotes['BBVA.MC']={price:10.5,date:'2026-12-21'};
 const hits=Model.evaluateAlerts(next,base,'2026-12-21T10:00:00.000Z');
 assert.equal(hits.length,1);
 assert.equal(n.notifyHits(hits,describe).shown,true);
 // Next refresh, price still above: alert already triggered, no new hit.
 const later=structuredClone(next);later.quotes['BBVA.MC']={price:11,date:'2026-12-22'};
 const hits2=Model.evaluateAlerts(later,next,'2026-12-22T10:00:00.000Z');
 assert.equal(hits2.length,0);
 assert.equal(n.notifyHits(hits2,describe).reason,'empty');
 assert.equal(native.calls.notify.length,1);
}

// Permission callback reaches the listener (Android result re-render).
{
 const n=Notifications.create(()=>fakeNative('granted'),()=>storageOf(new Map()));
 let seen=null;n.onPermission(s=>{seen=s;});
 n.permissionChanged('denied');assert.equal(seen,'denied');
 n.permissionChanged('bogus');assert.equal(seen,'granted');
}

console.log('notifications.test.mjs OK');
