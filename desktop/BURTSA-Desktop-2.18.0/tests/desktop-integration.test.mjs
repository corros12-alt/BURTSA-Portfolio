import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile,mkdtemp,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
const origin='http://127.0.0.1:38641';
const dir=await mkdtemp(join(tmpdir(),'burtsa-desktop-fixture-'));
let processChild;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function start(){
 processChild=spawn('./build/burtsa-linux-test',[],{env:{...process.env,BURTSA_TEST_DATA:dir,BURTSA_TEST_RELAY:'1'},stdio:['ignore','pipe','pipe']});
 for(let i=0;i<80;i++){try{const r=await fetch(origin);if(r.ok){assert.match(await r.text(),/Escritorio V2\.18\.0/);return;}}catch{}await sleep(50);}
 throw Error('desktop server did not start');
}
const local=(path,body,headers={})=>fetch(origin+path,{method:body===undefined?'GET':'POST',headers:{'X-Burtsa-Request':'desktop-v2.16',...(body===undefined?{}:{Origin:origin,'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
const nativeFetch=(u,o={})=>fetch(new URL(u,origin),{...o,headers:{...(o.headers||{}),Origin:origin}});
const context=()=>vm.createContext({window:{fetch:nativeFetch},location:{href:origin+'/',origin},URL,Headers,Request,Response,AbortController,AbortSignal,TextEncoder,crypto:webcrypto,setTimeout,clearTimeout,console,Uint8Array});
const testRequest=(ctx,path,payload)=>ctx.window.fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
const relay=(url,method='GET',accept='application/json',body='')=>fetch(origin+'/api/desktop/relay',{method:'POST',headers:{Origin:origin,'X-Burtsa-Request':'desktop-v2.16','X-Burtsa-Url':url,'X-Burtsa-Method':method,'X-Burtsa-Type':method==='POST'?'text/plain':'application/json','X-Burtsa-Accept':accept,'Content-Type':'application/octet-stream'},body});
try{
 await start();
 let r=await local('/api/desktop/state');assert.equal(r.status,404);
 r=await fetch(origin+'/api/desktop/state');assert.equal(r.status,403);
 r=await local('/api/desktop/state',{demo:{version:1},real:{purchases:[]}}, {Origin:'https://outside.invalid'});assert.equal(r.status,403);
 const book={mode:'real',real:{version:1,purchases:[{ticker:'PPFB.DE',qty:4}]},demo:{version:1,purchases:[]}};
 r=await local('/api/desktop/state',book);assert.equal(r.status,200);
 assert.deepEqual(await (await local('/api/desktop/state')).json(),book);
 const path=join(dir,'cartera.json');assert.deepEqual(JSON.parse(await readFile(path,'utf8')),book);
 const backupPath=join(dir,'cartera-preactualizacion-2.18.0.json');
 const backup= (originHeader=origin,body='') => fetch(origin+'/api/desktop/update-backup',{method:'POST',headers:{Origin:originHeader,'X-Burtsa-Request':'desktop-v2.16','Content-Type':'application/json'},body});
 r=await backup('https://outside.invalid');assert.equal(r.status,403);
 r=await backup(origin,'{}');assert.equal(r.status,400);
 r=await backup();assert.equal(r.status,200);assert.equal((await r.json()).ok,true);
 assert.deepEqual(await readFile(backupPath),await readFile(path));
 const change={...book,real:{...book.real,purchases:[{ticker:'BBVA',qty:7}]}};
 r=await local('/api/desktop/state',change);assert.equal(r.status,200);
 assert.deepEqual(JSON.parse(await readFile(backupPath,'utf8')),book);
 r=await backup();assert.equal(r.status,200);assert.deepEqual(JSON.parse(await readFile(backupPath,'utf8')),change);
 r=await local('/api/desktop/state',book);assert.equal(r.status,200);
 const github='https://api.github.com/repos/corros12-alt/BURTSA-Portfolio/releases?per_page=30';
 r=await relay(github);assert.equal(r.status,200);assert.equal(r.headers.get('X-Burtsa-Status'),'200');assert.deepEqual(await r.json(),[]);
 for(const url of [github+'&token=x','https://api.github.com/repos/other/repo/releases?per_page=30','https://api.github.com/repos/corros12-alt/BURTSA-Portfolio/releases/latest']){r=await relay(url);assert.equal(r.status,403);}
 r=await relay(github,'POST');assert.equal(r.status,403);

 // The approved brand assets are embedded and served as binary images.
 r=await fetch(origin+'/logo-burtsa.png?v=2.18.0');assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await r.arrayBuffer()),await readFile('web/logo-burtsa.png'));
 r=await fetch(origin+'/icon.ico?v=2.18.0');assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/x-icon');assert.deepEqual(Buffer.from(await r.arrayBuffer()),await readFile('web/icon.ico'));
 assert.match(await (await fetch(origin+'/')).text(),/logo-burtsa\.png\?v=2\.18\.0/);
 const ctx=context(),bridge=await (await fetch(origin+'/desktop-bridge.js')).text();vm.runInContext(bridge,ctx);
 const endpoint='https://script.google.com/macros/s/fixture_quotes_123/exec', token='a'.repeat(64), key='fixture_key';
 r=await testRequest(ctx,'/api/market/google',{endpoint,token,symbols:['BME:BBVA']});assert.equal(r.status,200);assert.equal((await r.json()).quotes[0].price,20.34);
 r=await testRequest(ctx,'/api/market/eod-close',{key,symbol:'PPFB.XETRA'});assert.equal(r.status,200);assert.equal((await r.json()).price,66.58);
 r=await testRequest(ctx,'/api/market/search',{key,query:'IE00B4ND3602',exchange:'XETRA'});assert.equal(r.status,200);assert.equal((await r.json()).results[0].isin,'IE00B4ND3602');
 r=await testRequest(ctx,'/api/market/dividends',{key,symbol:'PPFB.XETRA',from:'2026-12-01',to:'2026-12-17'});assert.equal(r.status,200);assert.equal((await r.json()).events[0].perShare,.5);
 r=await testRequest(ctx,'/api/market/fx',{currency:'USD',date:'2026-12-17'});assert.equal(r.status,200);assert.equal((await r.json()).rate,.92);
 r=await testRequest(ctx,'/api/market/us-catalog',{query:'Apple'});assert.equal(r.status,200);assert.ok((await r.json()).results.some(x=>x.code==='AAPL'));
 r=await testRequest(ctx,'/api/market/catalog',{query:'IE00B4ND3602'});assert.equal(r.status,200);assert.equal((await r.json()).data[0].ticker,'PPFB');
 r=await testRequest(ctx,'/api/backup/drive',{endpoint:'https://script.google.com/macros/s/fixture_backup_123/exec',token,action:'test'});assert.equal(r.status,200);assert.equal((await r.json()).folderId,'fixture-folder-123456');
 // Larger backup payload reaches the authenticated relay instead of being silently rejected.
 r=await relay('https://script.google.com/macros/s/fixture_backup_123/exec','POST','application/json','x'.repeat(55000));assert.equal(r.status,200);assert.equal(r.headers.get('X-Burtsa-Status'),'302');
 r=await relay('https://data-api.ecb.europa.eu/service/data/EXR/D.USD.EUR.SP00.A?format=csvdata','GET','text/csv');assert.equal(r.status,200);assert.match(await r.text(),/OBS_VALUE/);
 for(const url of ['http://eodhd.com/api/eod/PPFB.XETRA','https://evil.example/','https://eodhd.com/api/eod/%2E%2E/foo','https://eodhd.com/api/private/foo','https://script.google.com/macros/s/fixture_quotes_123/edit','https://127.0.0.1/api/market/search']){r=await relay(url);assert.equal(r.status,403,url);}
 // Graceful shutdown and restart proves the disk survives a process exit.
 r=await local('/api/desktop/quit',{});assert.equal(r.status,200);
 await new Promise(resolve=>processChild.once('exit',resolve));await start();
 assert.deepEqual(await (await local('/api/desktop/state')).json(),book);
 r=await local('/api/desktop/quit',{});assert.equal(r.status,200);
 console.log('Desktop: loopback, CSRF, persistence/restart, Google redirect, EODHD, dividends, FX, Nasdaq/OpenFIGI, Drive and restricted TLS destinations passed.');
}finally{
 if(processChild&&processChild.exitCode===null){processChild.kill();await new Promise(r=>processChild.once('exit',r));}
 await rm(dir,{recursive:true,force:true});
}
