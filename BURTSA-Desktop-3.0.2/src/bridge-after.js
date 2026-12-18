window.fetch=async function(input,init={}){
 const url=new URL(input instanceof Request?input.url:String(input),location.href);
 if(url.protocol==='burtsa:'&&url.hostname==='app'){
  if(url.pathname.startsWith('/api/market/')||url.pathname==='/api/backup/drive')return desktopWorker.fetch(new Request('https://burtsa.local'+url.pathname+url.search,init));
  if(url.pathname==='/api/desktop/relay'){
   const h=new Headers(init.headers||{});
   try{
    const r=await requestRelay(h.get('X-Burtsa-Url'),{method:h.get('X-Burtsa-Method'),headers:{'Content-Type':h.get('X-Burtsa-Type')||'application/json','Accept':h.get('X-Burtsa-Accept')||'application/json'},body:init.body,signal:init.signal});
    const out={'X-Burtsa-Status':String(r.status),'Content-Type':r.type||'application/json'};
    if(r.location)out['X-Burtsa-Location']=r.location;
    return new Response(r.body,{headers:out});
   }catch{return new Response(JSON.stringify({error:'No se pudo consultar el proveedor.'}),{status:502});}
  }
  return nativeFetch(input,init);
 }
 return fetch(url.href,init);
};
window.BurtsaDesktop={load:()=>N.load(),save:book=>N.save(JSON.stringify(book)),backupForUpdate:()=>N.backupForUpdate(),openData:()=>N.openData(),quit:()=>N.quit()};
})();
