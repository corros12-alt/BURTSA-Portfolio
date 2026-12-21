import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const require=createRequire(import.meta.url),M=require('../web/model.js'),Base=require('../web/backup.js');

// Legacy settings without the known-snapshot record still parse.
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
globalThis.sessionStorage=globalThis.localStorage;
store.set('burtsa.backup.drive.v28',JSON.stringify({endpoint:'https://script.google.com/macros/s/abcdefghijklmnopqrstuvwxyz/exec',folderId:'test-private-folder-id',enabled:true,last:'2026-12-21T09:00:00.000Z'}));
assert.equal(Base.settings().knownCreatedAt,'');
assert.equal(Base.remoteSuspicious(Base.settings(),'2026-12-21T08:00:00.000Z'),false,'own older snapshot is adopted');
assert.equal(Base.remoteSuspicious(Base.settings(),'2026-12-21T10:00:00.000Z'),true,'snapshot after our last save may be foreign');
assert.equal(Base.remoteSuspicious({knownCreatedAt:'2026-12-21T10:00:00.000Z'},'2026-12-21T10:00:00.000Z'),false);
assert.equal(Base.remoteSuspicious({knownCreatedAt:'2026-12-21T10:00:00.000Z'},'2026-12-21T11:00:00.000Z'),true);

const endpoint='https://script.google.com/macros/s/abcdefghijklmnopqrstuvwxyz/exec',folderId='test-private-folder-id',key='a'.repeat(64);
const day=M.dateToday();
async function snapshot(fee,stamp){const d=M.normalize(M.demo());d.purchases[0].fee=fee;const r=await Base.record(Base.prepare(M,d,day,stamp));return {...r,data:d};}
const known=await snapshot(1,day+'T08:00:00.000Z');
const remote1=await snapshot(2,day+'T09:00:00.000Z');
const tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10);
const remote2=await snapshot(3,tomorrow+'T10:00:00.000Z');
let remote=remote1,saves=[],records=new Map(),history=new Map(),prefs={endpoint,folderId,enabled:true,enabledAt:day+'T07:00:00.000Z',last:day+'T08:01:00.000Z',lastFile:Base.LATEST,knownCreatedAt:known.createdAt,knownDigest:known.id,dismissedCreatedAt:''};
const state={mode:'real',real:M.normalize(M.demo())};
const B={...Base,settings:()=>({...prefs}),token:()=>key,saveSettings:s=>prefs={...s},load:async()=>[...records.values()],put:async r=>records.set(r.id,{...r}),remove:async ids=>ids.forEach(id=>records.delete(id)),loadHistory:async()=>[...history.values()],putHistory:async r=>history.set(r.id,{...r}),removeHistory:async ids=>ids.forEach(id=>history.delete(id)),call:async(c,action,r)=>{
 if(action==='test')return {ok:true,version:3,folderId};
 if(action==='list')return {ok:true,version:3,folderId,copies:remote?[{fileId:'remote-file-id-1234',name:Base.LATEST,bytes:remote.bytes,createdAt:remote.createdAt}]:[],cursor:''};
 if(action==='read')return {ok:true,version:3,folderId,fileId:r.fileId,name:r.name,body:remote.body,digest:remote.id,createdAt:remote.createdAt};
 assert.equal(action,'save');saves.push(r.id);remote={...r,data:JSON.parse(r.body).data};return {ok:true,name:Base.LATEST,digest:r.id};
}};
let modals=[],confirmFn=null,toasts=[];
const ctx=vm.createContext({BurtsaBackup:B,M,state,ledgerTrusted:true,storeOk:true,loadError:'',divSyncEpoch:0,search:'',opSearch:'',filter:'all',order:'default',
 $:()=>null,$$:()=>[],esc:x=>String(x),btn:(label,action)=>`<button data-action="${action}">${label}</button>`,marketTime:x=>x,
 modal:(title,body)=>modals.push({title,body}),closeModal(){},confirmation:(msg,fn)=>{confirmFn=fn;},toast:m=>toasts.push(m),
 navigate(){},marketReset(){},download(){},err(){},localStorage:globalThis.localStorage,queueMicrotask,console});
vm.runInContext(await readFile(new URL('../web/backup-ui.js',import.meta.url),'utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);

// Startup: a newer Drive snapshot pauses saving and offers import, no overwrite.
assert.equal(await run('verifyDrive(true)'),true);
assert.equal(saves.length,0,'startup must not overwrite the newer snapshot');
assert.equal(run('backupConflictInfo.createdAt'),remote1.createdAt);
assert.equal(modals.at(-1).title,'Copia más reciente en Drive');
assert.ok(modals.at(-1).body.includes('Importar la copia de Drive'));

// Decide later: remembered, not prompted again for the same snapshot.
await run("backupResolveConflict('later')");
assert.equal(prefs.dismissedCreatedAt,remote1.createdAt);
const modalCount=modals.length;
assert.equal(await run('verifyDrive(true)'),true);
assert.equal(modals.length,modalCount,'dismissed snapshot is not offered again');
assert.equal(saves.length,0);

// Local edits stay pending while paused.
state.real.purchases[0].fee+=.5;await run('backupObserve()');await run('backupDrainTask');
assert.equal(saves.length,0,'paused save must not overwrite');
assert.equal(run('backupPending(B.settings()).length'),1);
assert.equal(run('driveWritable()'),true,'local editing stays available while paused');

// Confirmed overwrite uploads the local portfolio and clears the conflict.
await run("backupResolveConflict('overwrite')");
assert.ok(confirmFn,'overwrite asks for explicit confirmation');
await confirmFn();await run('backupDrainTask');
assert.equal(saves.length,1);
assert.ok([...history.values()].some(r=>r.reason==='before-conflict-overwrite'&&JSON.parse(r.body).data.purchases[0].fee===remote1.data.purchases[0].fee),'overwritten Drive copy kept in local history');
assert.equal(run('backupConflictInfo'),null);
assert.equal(prefs.knownDigest,saves[0]);
assert.equal(run('backupPending(B.settings()).length'),0);

// Another device saves again: the next local save detects it and pauses.
remote=remote2;run('backupRemoteCheckAt=0');
state.real.purchases[0].fee+=.5;await run('backupObserve()');await run('backupPump(true)');
assert.equal(saves.length,1,'conflict detected before saving');
assert.equal(run('backupConflictInfo.createdAt'),remote2.createdAt);

// Importing replaces the local portfolio, remembers the snapshot and does not re-upload it.
await run("backupResolveConflict('import')");
assert.equal(run('state.real.purchases[0].fee'),remote2.data.purchases[0].fee);
assert.equal(prefs.knownCreatedAt,remote2.createdAt);
assert.equal(prefs.knownDigest,remote2.id);
assert.equal(saves.length,1,'imported snapshot is not re-uploaded');
assert.equal(run('backupPending(B.settings()).length'),0);
assert.equal(run('backupConflictInfo'),null);

// Normal save with no foreign snapshot still works.
run('state.real.purchases[0].fee+=.5');await run('backupObserve()');await run('backupPump(true)');
assert.equal(saves.length,2);
assert.equal(prefs.knownDigest,saves[1]);
console.log('Cross-device conflict guard: startup offer, decide-later without nagging, paused save, confirmed overwrite, import without re-upload, normal save and legacy settings passed.');
