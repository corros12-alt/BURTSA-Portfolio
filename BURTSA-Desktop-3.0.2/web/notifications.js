/* System notifications for triggered price alerts. Native through the
   bridge: Electron Notification on desktop, NotificationManager with its
   own channel on Android (POST_NOTIFICATIONS on Android 13+, requested
   only when the user turns notifications on here, never at install).
   Opt-in: off until enabled in Configuración. One notification per batch
   of alerts triggered together, and an alert already notified in this
   session is never notified again; alerts are single-use, so a price that
   stays beyond the target does not repeat on later refreshes. */
(function(root){
'use strict';
const KEY='burtsa.notifications.v1';
const STATUSES=['granted','denied','prompt','unavailable'];
function create(nativeOf,storageOf){
 const notified=new Set();
 let permissionListener=null;
 function native(){try{const n=nativeOf();return n&&typeof n.notifyAlerts==='function'?n:null;}catch{return null;}}
 function storage(){try{return storageOf();}catch{return null;}}
 function enabled(){
  try{return storage()?.getItem(KEY)==='1';}catch{return false;}
 }
 function status(){
  const n=native();
  if(!n||typeof n.notificationStatus!=='function')return 'unavailable';
  try{const s=n.notificationStatus();return STATUSES.includes(s)?s:'unavailable';}catch{return 'unavailable';}
 }
 // Turning on is the only moment the system permission may be requested.
 function setEnabled(on){
  try{storage()?.setItem(KEY,on?'1':'0');}catch{/* keep working in memory */}
  if(on&&status()==='prompt'){
   const n=native();
   try{if(n&&typeof n.requestNotifications==='function')n.requestNotifications();}catch{/* status stays prompt */}
  }
  return status();
 }
 function request(){
  const n=native();
  try{if(n&&typeof n.requestNotifications==='function')n.requestNotifications();}catch{/* ignore */}
  return status();
 }
 function onPermission(fn){permissionListener=typeof fn==='function'?fn:null;}
 function permissionChanged(s){if(permissionListener)permissionListener(STATUSES.includes(s)?s:status());}
 // hits: triggered alerts from evaluateAlerts. describe(hit) returns the
 // human line for one alert. Returns {shown,reason,count}.
 function notifyHits(hits,describe){
  const rows=Array.isArray(hits)?hits.filter(h=>h&&h.id&&h.hit):[];
  if(!rows.length)return {shown:false,reason:'empty',count:0};
  if(!enabled())return {shown:false,reason:'disabled',count:0};
  const fresh=rows.filter(h=>!notified.has(h.id+'|'+h.hit.detectedAt));
  if(!fresh.length)return {shown:false,reason:'duplicate',count:0};
  const s=status();
  if(s!=='granted')return {shown:false,reason:s,count:0};
  const lines=fresh.map(h=>String(describe(h)).slice(0,160));
  const title=fresh.length===1?'Alerta de precio alcanzada':fresh.length+' alertas de precio alcanzadas';
  const body=(lines.slice(0,4).join('\n')+(lines.length>4?'\nY '+(lines.length-4)+' más.':'')).slice(0,600);
  let shown=false;
  try{shown=native().notifyAlerts(title,body,'burtsa-alerts')!==false;}catch{shown=false;}
  if(shown)for(const h of fresh)notified.add(h.id+'|'+h.hit.detectedAt);
  return {shown,reason:shown?'shown':'failed',count:shown?fresh.length:0};
 }
 function test(){
  if(status()!=='granted')return false;
  try{return native().notifyAlerts('BURTSA Portfolio','Notificación de prueba: así te avisaremos cuando una alerta alcance su precio objetivo.','burtsa-alerts-test')!==false;}catch{return false;}
 }
 return {KEY,enabled,setEnabled,status,request,onPermission,permissionChanged,notifyHits,test};
}
const api=create(()=>root.BurtsaNative,()=>root.localStorage);
api.create=create;
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Notifications=api;
})(globalThis);
