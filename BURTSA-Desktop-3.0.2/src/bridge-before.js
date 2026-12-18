(function(){
'use strict';
const N=window.BurtsaNative,nativeFetch=window.fetch.bind(window);
function requestRelay(url,init={}){
 const h=new Headers(init.headers||{});
 const req={url:String(url),method:String(init.method||'GET').toUpperCase(),type:h.get('Content-Type')||'application/json',accept:h.get('Accept')||'application/json',body:typeof init.body==='string'?init.body:''};
 const signal=init.signal;
 if(signal?.aborted)return Promise.reject(signal.reason||Error('Consulta cancelada.'));
 const call=N.relay(req);
 if(!signal)return call;
 return new Promise((resolve,reject)=>{const abort=()=>reject(signal.reason||Error('Consulta cancelada.'));signal.addEventListener('abort',abort,{once:true});call.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));});
}
async function fetch(input,init={}){
 let url=String(input instanceof Request?input.url:input);
 for(let i=0;i<5;i++){
  const r=await requestRelay(url,init),status=r.status;
  if(status>=300&&status<400&&r.location){
   if(init.redirect==='error')throw Error('Redirección externa no permitida.');
   if(init.redirect!=='manual'){
    url=new URL(r.location,url).href;
    if([301,302,303].includes(status)&&String(init.method).toUpperCase()==='POST')init={...init,method:'GET',body:''};
    continue;
   }
  }
  const headers=new Headers({'Content-Type':r.type||'application/json; charset=utf-8'});
  if(r.location)headers.set('Location',r.location);
  return new Response([204,205,304].includes(status)?null:r.body,{status,headers});
 }
 throw Error('Demasiadas redirecciones externas.');
}
