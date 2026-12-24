'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const {makeStorage}=require('../src/storage.cjs'),{validateRelay}=require('../src/relay.cjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'burtsa3-test-'));
const file=path.join(dir,'cartera.json'),migration=path.join(dir,'cartera-premigracion-3.0.0.json');
const old={mode:'real',real:{version:1,purchases:[{ticker:'BBVA.MC',qty:7}],sales:[],history:[]},demo:{version:1,purchases:[]}};
try{
 const original=JSON.stringify(old,null,2);fs.writeFileSync(file,original);
 const s=makeStorage(dir);assert.equal(s.load(),original);assert.equal(fs.readFileSync(migration,'utf8'),original);
 const changed=JSON.stringify({...old,real:{...old.real,purchases:[{ticker:'BBVA.MC',qty:9}]}});
 s.save(changed);assert.equal(s.load(),changed);assert.equal(fs.readFileSync(migration,'utf8'),original);
 s.backupForUpdate();assert.equal(fs.readFileSync(path.join(dir,'cartera-preactualizacion-3.0.9.json'),'utf8'),changed);
 assert.throws(()=>s.save('{}'));assert.equal(fs.readFileSync(file,'utf8'),changed);
 fs.writeFileSync(file,'damaged');assert.throws(()=>s.load());assert.throws(()=>s.save(changed));assert.equal(fs.readFileSync(file,'utf8'),'damaged');
 const api='https://api.github.com/repos/corros12-alt/BURTSA-Portfolio/releases?per_page=30',base={method:'GET',type:'application/json',accept:'application/json',body:''};
 assert.equal(validateRelay({...base,url:api}).hostname,'api.github.com');
 for(const url of [api+'&token=x','https://evil.invalid/','https://api.github.com:444/repos/corros12-alt/BURTSA-Portfolio/releases?per_page=30','https://api.github.com@evil.invalid/','http://api.github.com/'])assert.throws(()=>validateRelay({...base,url}));
 const google='https://script.google.com/macros/s/ABCDEFGHIJKLM/exec';
 assert.equal(validateRelay({...base,url:google,method:'POST',type:'text/plain;charset=UTF-8',body:'{}'}).hostname,'script.google.com');
 assert.throws(()=>validateRelay({...base,url:google,method:'GET'}));
 let calls=[];
 const N={load:()=>original,save:raw=>assert.equal(JSON.parse(raw).mode,'real'),backupForUpdate:()=>{},openData:()=>{},quit:()=>{},relay:async r=>{
  calls.push(r);validateRelay(r);
  if(r.url===api)return {status:200,body:'[]',type:'application/json'};
  if(r.url===google)return {status:302,body:'',location:'https://script.googleusercontent.com/macros/echo?test=1'};
  if(r.url.startsWith('https://script.googleusercontent.com/'))return {status:200,body:'{"quotes":[]}',type:'application/json'};
  throw Error('Unexpected request');
 }};
 const context=vm.createContext({window:{BurtsaNative:N,fetch:()=>{throw Error('Network should use IPC');}},location:{href:'burtsa://app/',origin:'burtsa://app'},URL,Headers,Request,Response,AbortController,AbortSignal,TextEncoder,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,console,Uint8Array});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../web/desktop-bridge.js'),'utf8'),context);
 (async()=>{
  assert.equal(context.window.BurtsaDesktop.load(),original);
  context.window.BurtsaDesktop.save(old);
  const r=await context.window.fetch('/api/desktop/relay',{method:'POST',headers:{'X-Burtsa-Url':api,'X-Burtsa-Method':'GET','X-Burtsa-Accept':'application/json'},body:''});
  assert.equal(r.headers.get('X-Burtsa-Status'),'200');assert.deepEqual(await r.json(),[]);
  const g=await context.window.fetch(google,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:'{}',redirect:'follow'});
  assert.deepEqual(await g.json(),{quotes:[]});assert.equal(calls.at(-1).method,'GET');assert.equal(calls.at(-1).body,'');
  const blocked=await context.window.fetch('/api/desktop/relay',{method:'POST',headers:{'X-Burtsa-Url':'https://evil.invalid/','X-Burtsa-Method':'GET'}});
  assert.equal(blocked.status,502);
  console.log('Electron: migración, copia previa, escritura protegida, relay y redirección Google aprobados.');
 })().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}));
}catch(e){fs.rmSync(dir,{recursive:true,force:true});throw e;}
