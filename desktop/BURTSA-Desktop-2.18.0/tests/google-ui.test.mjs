import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../web/google-ui.js',import.meta.url),'utf8');
const endpoint='https://script.google.com/macros/s/test_endpoint123/exec',old='a'.repeat(64),candidate='b'.repeat(64);
let token=old,settings={endpoint,interval:5,auto:true,remember:false,authRejected:false},stored=0,mode='fail',rendered=0;
const result={hidden:true,textContent:''},error={textContent:''},form={elements:[{disabled:false}]};
const fieldMap={endpoint,token:candidate,interval:'5',auto:'on',remember:'on'};
const context=vm.createContext({
 GoogleQuotes:{settings:()=>settings,token:()=>token,endpointOK:v=>v===endpoint,tokenOK:v=>/^[a-f0-9]{64}$/.test(v),fetchQuotes:async(s,c)=>{assert.equal(c.token,fieldMap.token);if(mode==='fail')throw Object.assign(Error('Rechazada'),{code:'GOOGLE_AUTH'});return {quotes:[],syncVersion:2,via:'fixture',retrievedAt:'2026-12-16'};},saveToken:(t,r)=>{token=t;assert.equal(r,true);stored++;},save:s=>{settings=s;},select(){},connectionState:()=>settings.authRejected?'rejected':'configured'},
 $:id=>({'#googleForm':form,'#googleResult':result,'#googleError':error}[id]||null),
 FormData:class{get(k){return fieldMap[k]??null;}has(k){return k in fieldMap;}},
 state:{real:{},mode:'demo'},M:{positions:()=>[],trackedAssets:()=>[]},refreshBusy:false,marketRunMessage:'',marketErrors:{},render:()=>rendered++,toast(){},marketTime:x=>x
});
vm.runInContext(source,context);await vm.runInContext('testAndSaveGoogle()',context);assert.equal(token,old);assert.equal(stored,0);assert.equal(settings.authRejected,false);assert.match(result.textContent,/No se ha sustituido/);
fieldMap.token=old;await vm.runInContext('testAndSaveGoogle()',context);assert.equal(settings.authRejected,true);assert.equal(stored,0);
mode='success';fieldMap.token=candidate;await vm.runInContext('testAndSaveGoogle()',context);assert.equal(token,candidate);assert.equal(stored,1);assert.equal(settings.authRejected,false);assert.equal(settings.remember,true);assert.equal(rendered,1);
console.log('UI verifies candidate before saving, retains old connection on failed replacement, and clears authentication pause after success.');
