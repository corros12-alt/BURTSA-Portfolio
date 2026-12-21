'use strict';
const https=require('node:https');
const API='/repos/corros12-alt/BURTSA-Portfolio/releases?per_page=30';
function validateRelay(r){
 if(!r||typeof r.url!=='string'||r.url.length>4096||!/^https:\/\/[\x21-\x7e]+$/.test(r.url)||typeof r.body!=='string'||typeof r.type!=='string'||typeof r.accept!=='string')throw Error('Consulta externa no válida.');
 const u=new URL(r.url),h=u.hostname,p=u.pathname+u.search,n=Buffer.byteLength(r.body),get=r.method==='GET',post=r.method==='POST';
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.hash||!['application/json','text/plain','text/csv'].includes(r.accept)||/[\r\n]/.test(r.type)||r.type.length>100)throw Error('Destino externo no autorizado.');
 let ok=false;
 if(h==='script.google.com')ok=post&&/^\/macros\/s\/[A-Za-z0-9_-]{10,250}\/exec$/.test(p)&&n<=16000000&&r.type.startsWith('text/plain');
 else if(h==='script.googleusercontent.com')ok=get&&!n&&p.startsWith('/macros/echo?');
 else if(h==='api.openfigi.com')ok=post&&['/v3/search','/v3/mapping'].includes(p)&&n<=4096&&r.type.startsWith('application/json');
 else if(get&&!n){
  if(h==='api.github.com')ok=p===API&&r.accept==='application/json';
  if(h==='api.frankfurter.dev')ok=p.startsWith('/v1/');
  if(h==='data-api.ecb.europa.eu')ok=p.startsWith('/service/data/EXR/D.');
  if(h==='www.nasdaqtrader.com')ok=['/dynamic/SymDir/nasdaqlisted.txt','/dynamic/SymDir/otherlisted.txt'].includes(p);
  if(h==='eodhd.com')ok=/^\/api\/(search|eod|div)\//.test(p);
 }
 if(!ok)throw Error('Destino externo no autorizado.');
 return u;
}
let active=0;
async function relay(r){
 const u=validateRelay(r);if(active>=12)throw Error('Demasiadas consultas simultáneas.');active++;
 try{return await new Promise((resolve,reject)=>{
  const headers={'Accept':r.accept,'User-Agent':'BURTSA-Portfolio/3.0.5','Accept-Encoding':'identity'};
  if(r.method==='POST'){headers['Content-Type']=r.type;headers['Content-Length']=Buffer.byteLength(r.body);}
  const request=https.request(u,{method:r.method,headers},res=>{
   let n=0;const chunks=[];res.on('data',b=>{n+=b.length;if(n>17_000_000){request.destroy(Error('Respuesta demasiado grande.'));return;}chunks.push(b);});
   res.on('end',()=>resolve({status:res.statusCode,body:Buffer.concat(chunks).toString('utf8'),location:res.headers.location||'',type:res.headers['content-type']||'application/json'}));
   res.on('error',reject);res.on('aborted',()=>reject(Error('Respuesta interrumpida.')));
  });
  const timer=setTimeout(()=>request.destroy(Error('Tiempo de conexión agotado.')),36000);
  request.on('close',()=>clearTimeout(timer));request.on('error',reject);
  request.end(r.method==='POST'?r.body:undefined);
 });}finally{active--;}
}
module.exports={validateRelay,relay};
