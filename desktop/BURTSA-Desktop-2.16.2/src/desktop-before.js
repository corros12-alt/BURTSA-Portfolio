/* Native loopback transport. Brokerage data stays on this PC. */
(function(){
'use strict';
const nativeFetch=window.fetch.bind(window);
const localHeader={'X-Burtsa-Request':'desktop-v2.16'};
async function fetch(input,init={}){
 const url=String(input instanceof Request?input.url:input);
 const headers=new Headers(init.headers||{}),method=String(init.method||'GET').toUpperCase();
 const r=await nativeFetch('/api/desktop/relay',{method:'POST',headers:{...localHeader,'X-Burtsa-Url':url,'X-Burtsa-Method':method,'X-Burtsa-Type':headers.get('Content-Type')||'application/json','X-Burtsa-Accept':headers.get('Accept')||'application/json','Content-Type':'application/octet-stream'},body:init.body??'',signal:init.signal,cache:'no-store',credentials:'omit'});
 if(!r.ok)throw Error('Conexión local al proveedor no disponible.');
 const status=Number(r.headers.get('X-Burtsa-Status'));if(!Number.isInteger(status)||status<200||status>599)throw Error('Respuesta local no válida.');
 if(init.redirect==='error'&&status>=300&&status<400)throw Error('Redirección externa no permitida.');
 const body=[204,205,304].includes(status)?null:await r.arrayBuffer(),out=new Headers({'Content-Type':'application/json; charset=utf-8'}),locationHeader=r.headers.get('X-Burtsa-Location');
 if(locationHeader)out.set('Location',locationHeader);
 return new Response(body,{status,headers:out});
}
