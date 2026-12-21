import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
const require=createRequire(import.meta.url);
const Secrets=require('../web/secrets.js');

// Fake native key store with the same contract as Electron safeStorage and
// the Android Keystore bridge: synchronous encrypt/decrypt to base64.
function fakeNative(key=randomBytes(32)){
 return {
  secretAvailable:()=>true,
  secretEncrypt(plain){
   const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
   const body=Buffer.concat([cipher.update(plain,'utf8'),cipher.final(),cipher.getAuthTag()]);
   return Buffer.concat([iv,body]).toString('base64');
  },
  secretDecrypt(encoded){
   const packed=Buffer.from(encoded,'base64'),iv=packed.subarray(0,12);
   const decipher=createDecipheriv('aes-256-gcm',key,iv);
   decipher.setAuthTag(packed.subarray(packed.length-16));
   return Buffer.concat([decipher.update(packed.subarray(12,packed.length-16)),decipher.final()]).toString('utf8');
  }
 };
}
const storageOf=map=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)});

// Encrypt/decrypt round-trip; only ciphertext is stored.
{
 const key=randomBytes(32),s=Secrets.create(()=>fakeNative(key));
 const stored=s.protect('clave-secreta-123','la clave de prueba');
 assert.ok(stored.startsWith('enc:v1:'));
 assert.ok(!stored.includes('clave-secreta-123'));
 // A fresh instance (new app start, empty cache) decrypts with the same key.
 assert.equal(Secrets.create(()=>fakeNative(key)).reveal(stored,'la clave de prueba'),'clave-secreta-123');
 assert.equal(s.status().available,true);
 assert.match(s.rememberLabel(),/cifrada/);
 assert.equal(s.noticeHTML(x=>x),'');
}

// Migration: legacy plaintext is encrypted in place on first read.
{
 const key=randomBytes(32),map=new Map([['k','token-en-claro']]);
 const s=Secrets.create(()=>fakeNative(key));
 assert.equal(s.get(storageOf(map),'k','la clave de prueba'),'token-en-claro');
 assert.ok(map.get('k').startsWith('enc:v1:'));
 assert.ok(!map.get('k').includes('token-en-claro'));
 assert.equal(Secrets.create(()=>fakeNative(key)).get(storageOf(map),'k','la clave de prueba'),'token-en-claro');
}

// Decrypt failure: reads as not configured, ciphertext is kept, notice shows.
{
 const stored=Secrets.create(()=>fakeNative()).protect('token-en-claro','la clave de prueba');
 const broken=Secrets.create(()=>fakeNative()); // different key: cannot decrypt
 assert.equal(broken.reveal(stored,'la clave de prueba'),'');
 assert.deepEqual(broken.status().failed,['la clave de prueba']);
 assert.match(broken.noticeHTML(x=>x),/No se pudo descifrar la clave de prueba/);
 assert.match(broken.noticeHTML(x=>x),/Vuelve a configurar/);
}

// Key store unavailable (or no native bridge): previous plaintext behaviour.
for(const nativeOf of [()=>({secretAvailable:()=>false,secretEncrypt(){throw Error('no');},secretDecrypt(){throw Error('no');}}),()=>undefined]){
 const s=Secrets.create(nativeOf),map=new Map([['k','token-en-claro']]);
 assert.equal(s.available(),false);
 assert.equal(s.protect('token-en-claro','la clave de prueba'),'token-en-claro');
 assert.equal(s.get(storageOf(map),'k','la clave de prueba'),'token-en-claro');
 assert.equal(map.get('k'),'token-en-claro'); // untouched without a key store
 assert.match(s.rememberLabel(),/sin cifrar/);
 assert.match(s.noticeHTML(x=>x),/no está disponible/);
}

// Integration: Drive, Google Finance and EODHD secrets through their modules.
const local=new Map(),session=new Map();
globalThis.localStorage=storageOf(local);
globalThis.sessionStorage=storageOf(session);
const endpoint='https://script.google.com/macros/s/abcdefghijklmnopqrstuvwxyz0123456789/exec';
const driveToken='a'.repeat(64),googleToken='b'.repeat(64),eodKey='eodhd-clave-de-prueba-123';
const allStored=()=>[...local.values(),...session.values()].join('\n');
function freshModules(){
 for(const name of ['secrets.js','backup.js','google.js','market.js'])
  delete require.cache[require.resolve('../web/'+name)];
 return {B:require('../web/backup.js'),G:require('../web/google.js'),Market:require('../web/market.js')};
}
function saveAll({B,G,Market}){
 B.saveConnection({endpoint,folderId:'carpeta-de-prueba-1',enabled:true,remember:true,enabledAt:new Date().toISOString(),last:'',lastFile:''},driveToken);
 G.save({endpoint,interval:15,auto:true,remember:true,lastAttempt:0,lastSuccess:0,authRejected:false});
 G.saveToken(googleToken,true);
 Market.saveKey(eodKey,true);
}
function assertReadable({B,G,Market}){
 assert.equal(B.token(),driveToken);
 assert.equal(B.settings().endpoint,endpoint);
 assert.equal(G.token(),googleToken);
 assert.equal(G.settings().endpoint,endpoint);
 assert.equal(G.connectionState(),'configured');
 assert.equal(Market.getKey(),eodKey);
 // QR pairing still works from the decrypted in-memory connection.
 const pairing=B.decodePairing(B.encodePairing({endpoint:B.settings().endpoint,token:B.token()}));
 assert.equal(pairing.token,driveToken);
 assert.equal(pairing.endpoint,endpoint);
}
function assertNoPlaintext(){
 const stored=allStored();
 for(const secret of [driveToken,googleToken,eodKey,endpoint])
  assert.ok(!stored.includes(secret),'plaintext secret left in storage: '+secret.slice(0,12));
}
// Phase 1: no key store yet (pre-update behaviour) writes plaintext.
globalThis.BurtsaNative={secretAvailable:()=>false,secretEncrypt(){throw Error('no');},secretDecrypt(){throw Error('no');}};
saveAll(freshModules());
assert.ok(allStored().includes(driveToken));
// Phase 2: after updating, startup migration encrypts everything in place
// without asking for the keys again, and the connections keep working.
const key=randomBytes(32);
globalThis.BurtsaNative=fakeNative(key);
assertReadable(freshModules());
assertNoPlaintext();
// Phase 3: a later start with the same key store reads the ciphertext.
assertReadable(freshModules());
assertNoPlaintext();
// Phase 4: decrypt failure treats connections as not configured, keeps the
// ciphertext for a future attempt and never touches portfolio data.
globalThis.BurtsaNative=fakeNative();
const broken=freshModules();
assert.equal(broken.B.token(),'');
assert.equal(broken.B.settings().endpoint,'');
assert.equal(broken.G.token(),'');
assert.notEqual(broken.G.connectionState(),'configured');
assert.equal(broken.Market.getKey(),'');
assert.ok(allStored().includes('enc:v1:'));
assertNoPlaintext();
console.log('secrets: cifrado, migración, fallo de descifrado y sin key store OK');
