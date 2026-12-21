import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const require=createRequire(import.meta.url),M=require('../web/model.js'),Base=require('../web/backup.js');
const endpoint='https://script.google.com/macros/s/abcdefghijklmnopqrstuvwxyz/exec',folderId='test-private-folder-id';
let version=3,key='',prefs={},failTest=false,failSave=false,wrongFolder=false,tests=0,saves=[],records=new Map();
const state={mode:'real',real:M.normalize(M.demo())};
const B={...Base,settings:()=>({...prefs}),token:()=>key,saveSettings:s=>prefs={...s},load:async()=>[...records.values()],put:async r=>records.set(r.id,{...r}),remove:async ids=>ids.forEach(id=>records.delete(id)),call:async(c,action,r)=>{
 assert.equal(c.endpoint,endpoint);assert.equal(c.token,key);
 if(action==='test'){tests++;if(failTest)throw Error('offline');return {ok:true,version,folderId:wrongFolder?'other-folder-123456':folderId};}
 if(action==='list')return {ok:true,version:3,folderId,copies:[],cursor:''};
 assert.equal(action,'save');assert.equal(c.folderId,folderId);if(failSave)throw Error('offline');saves.push(r.id);return {ok:true,name:Base.LATEST,digest:r.id};
}};
const gate={hidden:true,innerHTML:'',className:'drive-gate'};
const ctx=vm.createContext({BurtsaBackup:B,M,state,ledgerTrusted:true,$:s=>s==='#driveGate'?gate:null,$$:()=>[],toast(){},queueMicrotask,console,esc:v=>String(v??''),btn:(label,action,style='ghost')=>`<button class="button ${style}" data-action="${action}">${label}</button>`,marketTime:v=>String(v)});
// Browser load order: extras-ui.js (which defines historyRows()) runs before
// backup-ui.js in the same global scope. A same-named top-level declaration in
// backup-ui.js is a SyntaxError that silently kills the whole Drive gate,
// leaving the empty brown band Kepa saw in 3.0.7.
vm.runInContext(await readFile(new URL('../web/extras-ui.js',import.meta.url),'utf8'),ctx);
vm.runInContext(await readFile(new URL('../web/backup-ui.js',import.meta.url),'utf8'),ctx);
assert.equal(typeof ctx.renderDriveGate,'function','backup-ui.js must load after extras-ui.js');
assert.equal(typeof ctx.historyRows,'function','extras historyRows() must survive');
{
 const run=s=>vm.runInContext(s,ctx);
 assert.equal(gate.hidden,true,'gate starts hidden until it has content');
 run('renderDriveGate()');
 assert.equal(gate.hidden,false,'gate shows once rendered');
 assert.match(gate.innerHTML,/Cartera personal en solo lectura/,'gate renders real content, not an empty band');
}
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('driveWritable()'),false);
assert.equal(run("driveAllowsAction('add')"),false);
assert.equal(run("driveAllowsAction('exportPositions')"),true);
state.mode='demo';assert.equal(run("driveAllowsAction('add')"),true);assert.equal(run('driveGuard(true,true)'),false);state.mode='real';
key='a'.repeat(64);prefs={endpoint,folderId,enabled:true,enabledAt:new Date(Date.now()-10000).toISOString()};
assert.equal(run('driveWritable()'),false,'a stored key is not a verified connection');
failTest=true;assert.equal(await run('verifyDrive(true)'),false);assert.equal(run('driveWritable()'),false);assert.equal(saves.length,0);
failTest=false;wrongFolder=true;assert.equal(await run('verifyDrive(true)'),false);assert.equal(run('driveWritable()'),false);assert.equal(saves.length,0);
wrongFolder=false;version=2;assert.equal(await run('verifyDrive(true)'),false);assert.equal(saves.length,0);version=3;assert.equal(await run('verifyDrive(true)'),true);assert.equal(run('driveWritable()'),true);assert.equal(saves.length,1,'existing portfolio protected before unlocking');
// Two modifications must be sent immediately, not at the next minute tick.
state.real.purchases[0].fee+=.25;await run('backupObserve()');await run('backupDrainTask');assert.equal(saves.length,2);
state.real.purchases[0].fee+=.25;await run('backupObserve()');await run('backupDrainTask');assert.equal(saves.length,3);assert.equal(records.size,1,'confirmed local copies are replaced');
// An interrupted upload keeps the snapshot and blocks further mutations.
failSave=true;state.real.purchases[0].fee+=.25;await run('backupObserve()');await run('backupDrainTask');assert.equal(saves.length,3);assert.equal(run('driveWritable()'),false);assert.equal(run('backupPending(B.settings()).length'),1);assert.equal(records.size,2,'retain prior confirmation until new snapshot is acknowledged');assert.equal(run("driveAllowsAction('delete')"),false);
failSave=false;assert.equal(await run('verifyDrive(true)'),true);assert.equal(saves.length,4);assert.equal(records.size,1,'compact only after acknowledgement');assert.equal(run('backupPending(B.settings()).length'),0);assert.equal(run('driveWritable()'),true);
// Losing a session key invalidates the proof immediately, without deleting the portfolio.
key='';assert.equal(run('driveWritable()'),false);assert.equal(run('driveAllowsAction("sell")'),false);assert.ok(state.real.purchases.length);assert.equal(await run('verifyDrive(true)'),false);
assert.ok(tests>=4);console.log('Required Drive: startup lock, demo and export, verified folder, initial protection, instant backups, failed upload lock, retry, and session key loss passed.');
