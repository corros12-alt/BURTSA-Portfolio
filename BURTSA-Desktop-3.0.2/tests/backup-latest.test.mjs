import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const require=createRequire(import.meta.url),M=require('../web/model.js'),B=require('../web/backup.js');
const token='a'.repeat(64),folderId='test-private-folder-id',endpoint='https://script.google.com/macros/s/abcdefghijklmnopqrstuvwxyz/exec';
const day=M.dateToday(),stamp=day+'T10:00:00.000Z',d=M.normalize(M.demo());
const r1=await B.record(B.prepare(M,d,day,stamp));d.purchases[0].fee+=3;
const r2=await B.record(B.prepare(M,d,day,day+'T11:00:00.000Z'));d.purchases[0].fee+=4;
const r3=await B.record(B.prepare(M,d,day,day+'T12:00:00.000Z'));
let files=[],props={BURTSA_BACKUP_FOLDER_ID:folderId},made=0,writes=0,lock=false,failWrite=false,failDescription=false;
const iterator=arr=>{let i=0;return {hasNext:()=>i<arr.length,next:()=>arr[i++],getContinuationToken:()=>String(i)}};
const folder={getId:()=>folderId,getFiles:()=>iterator(files),getFilesByName:n=>iterator(files.filter(f=>f.name===n)),getUrl:()=>folderId,createFile(name,body,mime){made++;const f={id:'private-file-id-'+made,name,body,mime,description:'',trashed:false,getId(){return this.id;},getName(){return this.name;},getMimeType(){return this.mime;},getParents(){return iterator([folder]);},isTrashed(){return this.trashed;},getSize(){return Buffer.byteLength(this.body);},getBlob(){return {getDataAsString:()=>this.body};},getDescription(){return this.description;},setDescription(s){if(failDescription)throw Error('not available');this.description=s;return this;},setContent(s){if(failWrite)throw Error('not available');writes++;this.body=s;return this;}};files.push(f);return f;}};
const context=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v})},DriveApp:{getFolderById:id=>{assert.equal(id,folderId);return folder;},getFileById:id=>{const f=files.find(f=>f.id===id);if(!f)throw Error('not found');return f;},continueFileIterator:c=>iterator(files.slice(+c))},Utilities:{newBlob:s=>({getBytes:()=>Array.from(Buffer.from(s,'utf8'))}),DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(_,bytes)=>Array.from(createHash('sha256').update(Buffer.from(bytes)).digest())},LockService:{getScriptLock:()=>({tryLock(){lock=true;return true;},hasLock:()=>lock,releaseLock(){lock=false;}})},ContentService:{createTextOutput:t=>({text:t,setMimeType(){return this;}}),MimeType:{JSON:'application/json'}},console:{log(){}}});
vm.runInContext(B.script(token),context);
const run=b=>JSON.parse(context.doPost({postData:{contents:JSON.stringify({token,folderId,...b})}}).text);
const save=r=>run({action:'saveLatest',body:r.body,digest:r.id});
const legacy=folder.createFile(B.filename(r1),r1.body,'application/json');
assert.equal(run({action:'test'}).version,3);
assert.equal(run({action:'save',body:r1.body,digest:r1.id}).error,'FORMAT');
assert.equal(run({action:'saveLatest',body:r1.body,digest:r1.id,token:'bad'}).error,'AUTH');
assert.equal(run({action:'saveLatest',body:r1.body,digest:r1.id,folderId:'other-folder-id'}).error,'FOLDER');
const first=save(r1);assert.equal(first.name,B.LATEST);assert.equal(files.length,2);
assert.equal(save(r1).fileId,first.fileId);assert.equal(writes,0);assert.equal(files.length,2);
const second=save(r2);assert.equal(second.fileId,first.fileId);assert.equal(writes,1);assert.equal(files.length,2);assert.equal(legacy.body,r1.body);
assert.equal(save(r1).error,'STALE');assert.equal(files.length,2);
const f=files.find(x=>x.id===first.fileId);
assert.equal(f.body,r2.body);
failWrite=true;assert.equal(save(r3).error,'DRIVE');assert.equal(f.body,r2.body);failWrite=false;
failDescription=true;assert.equal(save(r3).error,'DRIVE');assert.equal(f.body,r3.body);assert.equal(run({action:'read',fileId:f.id,name:B.LATEST}).error,'INTEGRITY');
failDescription=false;assert.equal(save(r3).ok,true);assert.equal(files.length,2);assert.equal(writes,2);
const list=run({action:'list',cursor:''}),latest=list.copies.find(x=>x.name===B.LATEST);
assert.equal(latest.createdAt,r3.createdAt);assert.equal(latest.fileId,first.fileId);
assert.equal(run({action:'read',fileId:f.id,name:B.LATEST}).body,r3.body);
assert.equal(run({action:'read',fileId:legacy.id,name:legacy.name}).body,r1.body);
assert.equal(run({action:'read',fileId:legacy.id,name:B.LATEST}).error,'FILE');
let duplicate=folder.createFile(B.LATEST,r2.body,'application/json');assert.equal(save(r3).error,'CONFLICT');assert.equal(duplicate.body,r2.body);files=files.filter(x=>x!==duplicate);
assert.equal(lock,false);
// Exercise the actual renderer client and worker proxy with the V3 Apps Script fixture.
const code=await readFile(new URL('../dist/server/index.js',import.meta.url),'utf8'),W=(await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))).default;
const nativeFetch=globalThis.fetch;
let sentAction='',legacyMode=false,rawResponse=null;
globalThis.fetch=async (url,options)=>{
 if(String(url).startsWith('/api/backup/drive'))return W.fetch(new Request('https://burtsa.local'+url,options));
 const u=new URL(String(url));
 if(u.origin==='https://script.google.com'){const b=JSON.parse(options.body);sentAction=b.action;rawResponse=legacyMode?{error:'FORMAT'}:run(b);return new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/macros/echo?test=1'}});}
 assert.equal(u.hostname,'script.googleusercontent.com');assert.equal(options.method,'GET');return Response.json(rawResponse);
};
try{
 const connection={endpoint,token,folderId};
 const test=await B.call(connection,'test');assert.equal(test.version,3);
 const saved=await B.call(connection,'save',r3);assert.equal(saved.fileId,first.fileId);assert.equal(sentAction,'saveLatest');
 const rows=await B.call(connection,'list',{cursor:''});assert.equal(rows.copies.find(x=>x.name===B.LATEST).createdAt,r3.createdAt);
 const read=await B.call(connection,'read',latest);assert.equal(read.body,r3.body);
 assert.deepEqual((await B.verifySnapshot(M,read.body,read.digest,B.LATEST)).data,M.normalize(d));
 await assert.rejects(B.verifySnapshot(M,read.body+' ',read.digest,B.LATEST),/integridad/);
 await assert.rejects(B.call(connection,'save',r1),e=>e.code==='STALE');
 // Old scripts do not accept the distinct action, so this cannot create extra historical files.
 legacyMode=true;await assert.rejects(B.call(connection,'save',r3),e=>e.code==='UPGRADE');assert.equal(sentAction,'saveLatest');
}finally{globalThis.fetch=nativeFetch;}
console.log('V3 backup: same Drive file/ID, idempotent retry, legacy preservation, failed-write safety, stale rejection, checksum, restoration metadata and V1/V2 upgrade gate verified.');
