import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const require=createRequire(import.meta.url),M=require('../web/model.js'),B=require('../web/backup.js');
const day=M.dateToday(),stamp=day+'T10:00:00.000Z',d=M.normalize(M.demo());
d.quotes={};d.nativeQuotes={};
const p=B.prepare(M,d,day,stamp),r=await B.record(p);
assert.equal(JSON.parse(r.body).mode,'real');assert.equal(JSON.parse(r.body).data.purchases.length,d.purchases.length);
assert.equal(B.prepare(M,M.empty(),day,stamp),null);assert.equal(JSON.parse(B.prepare(M,M.empty(),day,stamp,true).body).data.purchases.length,0);
assert.equal(B.shouldCapture(null,r),true);
assert.equal(B.shouldCapture(r,r),false);
assert.equal(B.shouldCapture(r,{...r,day:'2099-01-01'}),true);
const changed=M.normalize(d);changed.purchases[0].fee+=.25;
assert.equal(B.shouldCapture(r,await B.record(B.prepare(M,changed,day,stamp))),true);
const quoted=M.normalize(d);M.recordQuote(quoted,quoted.purchases[0].ticker,{price:23,date:day,source:'Google Finance',marketPrice:23,currency:'EUR',fxRate:1,fxDate:day,fetchedAt:stamp});
assert.equal(B.shouldCapture(r,await B.record(B.prepare(M,quoted,day,stamp))),false); // daily automatic quote snapshot
const manual=M.normalize(d);M.recordQuote(manual,manual.purchases[0].ticker,{price:23,date:day});
assert.equal(B.shouldCapture(r,await B.record(B.prepare(M,manual,day,stamp))),true);
assert.deepEqual(B.prune(Array.from({length:35},(_,i)=>({...r,id:String(i),createdAt:new Date(Date.parse(stamp)+i*1000).toISOString()}))).sort(),['0','1','2','3','4']);
assert.equal(B.filename(r),'BURTSA-'+stamp.replace(/[:.]/g,'-')+'-'+r.id.slice(0,16)+'.json');
assert.equal(B.endpointOK('https://script.google.com.evil.example/macros/s/abcdefghijkl/exec'),false);
const token='a'.repeat(64),folderId='test-private-folder-id',fileId='test-private-file-id',endpoint='https://script.google.com/macros/s/abcdefghijklmnopqrstuvwxyz/exec';
let props={},files=[],lock=false,created=0;
const json=x=>({text:x,setMimeType(){return this;}});
const iterator=arr=>{let i=0;return {hasNext:()=>i<arr.length,next:()=>arr[i++],getContinuationToken:()=>String(i)}};
const folder={getFiles:()=>iterator(files),getId:()=>folderId,getUrl:()=> 'https://drive.google.com/drive/folders/'+folderId,getFilesByName:name=>{let matches=files.filter(f=>f.name===name),i=0;return {hasNext:()=>i<matches.length,next:()=>matches[i++]};},createFile(name,body,mime){assert.equal(mime,'application/json');const f={name,body,getId:()=>fileId,getName:()=>name,getSize:()=>Buffer.byteLength(body),getParents:()=>iterator([folder]),isTrashed:()=>false,getMimeType:()=>mime,getBlob:()=>({getDataAsString:()=>body})};files.push(f);return f;}};
const context=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v})},DriveApp:{getFileById:id=>{const f=files.find(f=>f.getId()===id);if(!f)throw Error('missing');return f;},continueFileIterator:cursor=>iterator(files.slice(Number(cursor))),createFolder:()=>{created++;return folder;},getFolderById:id=>{assert.equal(id,folderId);return folder;}},Utilities:{newBlob:s=>({getBytes:()=>Array.from(Buffer.from(s,'utf8'))}),DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(_,bytes)=>Array.from(createHash('sha256').update(Buffer.from(bytes)).digest())},LockService:{getScriptLock:()=>({tryLock:()=>{lock=true;return true;},hasLock:()=>lock,releaseLock:()=>{lock=false;}})},ContentService:{createTextOutput:json,MimeType:{JSON:'application/json'}},console:{log(){}}});
vm.runInContext(B.script(token,1),context);
const run=b=>JSON.parse(context.doPost({postData:{contents:JSON.stringify(b)}}).text);
assert.equal(run({action:'test',token}).error,'SETUP');context.configurarCopiasBurtsa();context.configurarCopiasBurtsa();assert.equal(created,1);
assert.equal(run({action:'test',token:'bad'}).error,'AUTH');
assert.deepEqual(run({action:'test',token}),{ok:true,version:1,folderId});
const request={action:'save',token,body:r.body,digest:r.id,folderId};
assert.equal(run({...request,folderId:'another-folder-id'}).error,'FOLDER');assert.equal(files.length,0);
assert.equal(run(request).name,B.filename(r));assert.equal(run(request).digest,r.id);assert.equal(files.length,1); // idempotent retry
assert.equal(run({...request,body:r.body+' '}).error,'FORMAT');assert.equal(run({token,action:'delete'}).error,'FORMAT');assert.equal(lock,false);
assert.deepEqual(M.normalize(JSON.parse(files[0].body).data),M.normalize(d));
// Exercise Worker proxy with mock Apps Script (never transmit fixtures outside this test).
const code=await readFile(new URL('../dist/server/index.js',import.meta.url),'utf8'),W=(await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))).default;
const nativeFetch=globalThis.fetch;let calls=0,lastResponse=null;
globalThis.fetch=async (url,options)=>{
 calls++;const u=new URL(String(url));
 if(u.origin==='https://script.google.com'){assert.equal(String(url),endpoint);assert.equal(options.method,'POST');lastResponse=run(JSON.parse(options.body));return new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/macros/echo?test=1'}});}
 assert.equal(u.origin,'https://script.googleusercontent.com');assert.equal(options.method,'GET');assert.equal(options.body,undefined);return Response.json(lastResponse);
};
const req=(patch={},origin='https://burtsa.example')=>new Request('https://burtsa.example/api/backup/drive',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({endpoint,token,action:'save',body:r.body,digest:r.id,folderId,...patch})});
try{
 const res=await W.fetch(req());assert.equal(res.status,200);assert.equal((await res.json()).digest,r.id);assert.equal(files.length,1);
 const tested=await W.fetch(req({action:'test',body:undefined,digest:undefined,folderId:undefined}));assert.deepEqual(await tested.json(),{ok:true,version:1,folderId});
 assert.equal((await W.fetch(req({},'https://unknown.example'))).status,403);
 assert.equal((await W.fetch(req({endpoint:'https://other.example/test'}))).status,400);
 assert.equal((await W.fetch(req({digest:'b'.repeat(64)}))).status,400);
 assert.equal(calls,4);
 const oldList=await W.fetch(req({action:'list',cursor:''}));assert.equal(oldList.status,409);assert.equal((await oldList.json()).code,'UPGRADE');
 // Update exactly the same project and retain the existing Drive folder and files.
 // V2 is evaluated in a fresh script context, as Apps Script does on deployment.
 const upgraded=vm.createContext({...context});vm.runInContext(B.script(token,2),upgraded);
 const runV2=b=>JSON.parse(upgraded.doPost({postData:{contents:JSON.stringify(b)}}).text);
 upgraded.configurarCopiasBurtsa();assert.equal(created,1);assert.equal(runV2({action:'test',token}).version,2);
 const name=B.filename(r),list={action:'list',token,folderId,cursor:''},read={action:'read',token,folderId,fileId,name};
 assert.equal(runV2({...list,token:'bad'}).error,'AUTH');assert.equal(runV2({...list,folderId:'another-folder-id'}).error,'FOLDER');
 const l=runV2(list);assert.equal(l.copies.length,1);assert.equal(l.copies[0].name,name);assert.equal(l.copies[0].fileId,fileId);
 assert.equal(runV2(read).body,r.body);assert.equal(runV2(read).digest,r.id);assert.equal(runV2({...read,name:name.replace(/a(?=[a-f0-9]*\.json)/,'b')+'x'}).error,'FORMAT');
 const outside={...files[0],getId:()=> 'outside-private-file',getParents:()=>iterator([{getId:()=> 'other-folder'}]),getBlob:()=>{throw Error('must never read outside folder')}};files.push(outside);
 assert.equal(runV2({...read,fileId:'outside-private-file'}).error,'FILE');assert.equal(runV2(list).copies.length,1);
 assert.equal(runV2({action:'delete',token,folderId,fileId}).error,'FORMAT');
 assert.equal(runV2(request).version,2);assert.equal(files.length,2);
 const snapshot=await B.verifySnapshot(M,r.body,r.id,name);assert.deepEqual(snapshot.data,M.normalize(d));
 await assert.rejects(B.verifySnapshot(M,r.body+' ',r.id,name),/integridad/);
 await assert.rejects(B.verifySnapshot(M,r.body,r.id,name.replace(stamp.slice(0,10),'2000-01-01')),/coincide/);
 globalThis.fetch=async (url,options)=>{
  const u=new URL(String(url));if(u.origin==='https://script.google.com'){lastResponse=runV2(JSON.parse(options.body));return new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/macros/echo?test=1'}});}
  assert.equal(options.method,'GET');assert.equal(options.body,undefined);return Response.json(lastResponse);
 };
 assert.equal((await (await W.fetch(req({action:'test'}))).json()).version,2);
 const gotList=await W.fetch(req({action:'list',cursor:''}));assert.equal(gotList.status,200);assert.equal((await gotList.json()).copies.length,1);
 const gotRead=await W.fetch(req({action:'read',fileId,name}));assert.equal(gotRead.status,200);assert.equal((await gotRead.json()).body,r.body);
 assert.equal((await W.fetch(req({action:'read',fileId:'outside-private-file',name}))).status,403);
 assert.equal((await W.fetch(req({action:'read',fileId,name:'arbitrary.json'}))).status,400);
 assert.equal((await W.fetch(req({action:'list',cursor:'x'.repeat(8193)}))).status,400);
 globalThis.fetch=async()=>Response.json({...runV2(read),body:r.body+' '});assert.equal((await W.fetch(req({action:'read',fileId,name}))).status,422);
 globalThis.fetch=async ()=>new Response(null,{status:302,headers:{Location:'https://other.example/capture'}});
 assert.equal((await W.fetch(req())).status,502);
}finally{globalThis.fetch=nativeFetch;}
console.log('V1/V2 Drive compatibility, restricted list/read, preexisting copies, integrity and recovery; versioned snapshots, daily/transaction change detection, retention, recovery format, Apps Script folder setup, token check, idempotency, exact response and redirect safety verified.');
