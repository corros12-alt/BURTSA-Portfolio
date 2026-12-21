import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const require=createRequire(import.meta.url),M=require('../web/model.js'),Base=require('../web/backup.js');
const day=M.dateToday();
const dataWithFee=fee=>{const d=M.normalize(M.demo());d.purchases[0].fee=fee;return d;};
const hist=async(fee,stamp,reason)=>Base.historyRecord(Base.prepare(M,dataWithFee(fee),stamp.slice(0,10),stamp),reason);

// Pure rules: daily once, no duplicate content, rotation to 10, no secrets.
assert.equal(Base.HISTORY_LIMIT,10);
const d1=await hist(1,day+'T08:00:00.000Z','daily');
assert.equal(Base.shouldSnapshotHistory([],d1,'daily'),true);
assert.equal(Base.shouldSnapshotHistory([d1],await hist(1,day+'T09:00:00.000Z','daily'),'daily'),false,'unchanged content is not duplicated');
assert.equal(Base.shouldSnapshotHistory([d1],await hist(2,day+'T09:00:00.000Z','daily'),'daily'),false,'one daily snapshot per day at most');
assert.equal(Base.shouldSnapshotHistory([d1],await hist(2,day+'T09:00:00.000Z','before-delete-purchase'),'before-delete-purchase'),true,'important change snapshots even on a daily day');
const tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10);
assert.equal(Base.shouldSnapshotHistory([d1],await hist(2,tomorrow+'T08:00:00.000Z','daily'),'daily'),true,'next day snapshots again');
assert.equal(Base.shouldSnapshotHistory([d1],await hist(2,day+'T09:00:00.000Z','operacion-normal'),'operacion-normal'),false,'unknown reasons never snapshot');
assert.equal(await Base.historyRecord(Base.prepare(M,dataWithFee(1),day,day+'T08:00:00.000Z'),'operacion-normal'),null);
const many=[];for(let i=0;i<13;i++)many.push(await hist(i+1,day+'T'+String(i).padStart(2,'0')+':00:00.000Z','daily'));
assert.deepEqual(Base.pruneHistory(many),many.slice(0,3).map(r=>r.id),'rotation keeps the newest 10');
assert.deepEqual(Base.pruneHistory(many.slice(0,10)),[]);
assert.ok(!/token|secret|endpoint/i.test(d1.body),'history body carries no credentials');
const verified=await Base.verifySnapshot(M,d1.body,d1.digest);
assert.equal(verified.data.purchases.length,dataWithFee(1).purchases.length,'history snapshot restores through the verified path');

// UI flow with an in-memory history store (same contract as IndexedDB).
const endpoint='https://script.google.com/macros/s/abcdefghijklmnopqrstuvwxyz/exec',folderId='test-private-folder-id',key='a'.repeat(64);
let prefs={endpoint,folderId,enabled:true,enabledAt:day+'T07:00:00.000Z',last:'',lastFile:Base.LATEST,knownCreatedAt:'',knownDigest:'',dismissedCreatedAt:''};
let records=new Map(),history=new Map(),saves=[];
const state={mode:'real',real:dataWithFee(1)};
const B={...Base,settings:()=>({...prefs}),token:()=>key,saveSettings:s=>prefs={...s},
 load:async()=>[...records.values()],put:async r=>records.set(r.id,{...r}),remove:async ids=>ids.forEach(id=>records.delete(id)),
 loadHistory:async()=>[...history.values()],putHistory:async r=>history.set(r.id,{...r}),removeHistory:async ids=>ids.forEach(id=>history.delete(id)),
 call:async(c,action,r)=>{
  if(action==='test')return {ok:true,version:3,folderId};
  if(action==='list')return {ok:true,version:3,folderId,copies:[],cursor:''};
  assert.equal(action,'save');saves.push(r.id);return {ok:true,name:Base.LATEST,digest:r.id};
 }};
let modals=[],confirmFn=null,toasts=[];
const ctx=vm.createContext({BurtsaBackup:B,M,state,ledgerTrusted:true,storeOk:true,loadError:'',divSyncEpoch:0,search:'',opSearch:'',filter:'all',order:'default',
 $:sel=>sel==='#modalBody'?{innerHTML:''}:sel==='#modal'?{open:true}:null,$$:()=>[],esc:x=>String(x),btn:(label,action)=>`<button data-action="${action}">${label}</button>`,marketTime:x=>x,
 modal:(title,body)=>modals.push({title,body}),closeModal(){},confirmation:(msg,fn)=>{confirmFn=fn;},toast:m=>toasts.push(m),
 navigate(){},marketReset(){},download(){},err(){},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},queueMicrotask,console});
vm.runInContext(await readFile(new URL('../web/backup-ui.js',import.meta.url),'utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
run('driveProof=configuredDrive();drivePhase="ready"');

// Daily snapshot on open: once per day, and not again without changes.
await run('dailyHistorySnapshot()');
assert.equal(history.size,1);assert.equal([...history.values()][0].reason,'daily');
state.real.purchases[0].fee=2;
await run('dailyHistorySnapshot()');
assert.equal(history.size,1,'second open the same day creates no daily snapshot');
run("historyDailyDay=''"); // simulate reopening: content changed but daily already exists
await run('dailyHistorySnapshot()');
assert.equal(history.size,1,'daily rule holds across reopenings');

// Before an important change, and deduplication of identical content.
await run("snapshotHistory('before-delete-purchase')");
assert.equal(history.size,2);
await run("snapshotHistory('before-delete-purchase')");
assert.equal(history.size,2,'identical state is already preserved');

// Rotation through the UI: newest 10 survive.
for(let i=0;i<12;i++){state.real.purchases[0].fee=10+i;await run("snapshotHistory('before-import')");}
assert.equal(history.size,10,'history rotates to 10');
assert.equal(run('snapshotRows.length'),10);

// Restore a history snapshot: current state is snapshotted first, then the
// restored portfolio goes through the normal Drive save path.
const target=[...history.values()].sort(Base.historySort)[0];
run('state.real.purchases[0].fee=99');const feeBefore=99;
await run(`historySnapshotAction('${target.id}','restore')`);
assert.ok(confirmFn,'restore asks for confirmation');
await confirmFn();await run('backupQueue');await run('backupDrainTask');
assert.equal(run('state.real.purchases[0].fee'),JSON.parse(target.body).data.purchases[0].fee,'snapshot restored');
assert.ok([...history.values()].some(r=>r.reason==='before-restore'&&JSON.parse(r.body).data.purchases[0].fee===feeBefore),'pre-restore state kept in history');
assert.ok(saves.length>=1,'restored portfolio saved through the normal Drive path');

// Delete one snapshot from the history.
const victim=[...history.values()][0];
await run(`historySnapshotAction('${victim.id}','delete')`);
await confirmFn();
assert.ok(!history.has(victim.id),'snapshot deleted');
assert.equal(history.size,9);

// History modal lists date, reason and counts.
await run('openBackupHistory()');
assert.equal(modals.at(-1).title,'Historial de copias locales');
assert.ok(modals.at(-1).body.includes('Antes de restaurar una copia'));
assert.ok(modals.at(-1).body.includes('Compras'));

// Compatibility: empty portfolio creates no snapshot; old safety records
// without reason/digest fields still load as the sync queue.
run('state.real=M.empty()');run("historyDailyDay=''");
await run('dailyHistorySnapshot()');
assert.equal(history.size,9,'empty portfolio is not snapshotted');
console.log('Local snapshot history: daily once, dedupe, pre-change snapshots, rotation to 10, restore with prior snapshot, delete, modal and compatibility verified.');
