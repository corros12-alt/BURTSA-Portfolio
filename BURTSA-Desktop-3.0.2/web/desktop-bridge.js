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

// Outbound market requests: EODHD, Frankfurter and validated Apps Script deployments.
const JSON_HEADERS={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:JSON_HEADERS});
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const symbolOK=s=>typeof s==='string'&&/^[A-Z0-9][A-Z0-9._^=-]{0,23}$/.test(s);
const text=(v,max=100)=>String(v??'').trim().slice(0,max);
const limitNumber=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e9;
const typeFor=t=>/\betc\b|exchange.traded commodit/i.test(t)?'ETC':/\betn\b|exchange.traded note/i.test(t)?'ETN':/\betf\b|exchange.traded fund/i.test(t)?'ETF':/stock|equity|ordinary share|preferred share/i.test(t)?'Acción':null;
async function externalJSON(url){const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);try{const r=await fetch(url,{headers:{Accept:'application/json'},redirect:'error',signal:controller.signal});if(!r.ok){const messages={401:'La clave API no es válida.',403:'El proveedor no permite esta consulta con tu clave o plan.',404:'El proveedor no ha encontrado el valor.',429:'Límite de consultas del proveedor alcanzado.'};throw Object.assign(new Error(messages[r.status]||'El proveedor no está disponible en este momento.'),{status:r.status===429?429:r.status===401||r.status===403?403:502});}return await r.json();}catch(e){if(e.status)throw e;throw Object.assign(new Error('No se pudo conectar con EODHD desde el servidor de BURTSA.'),{status:502,code:'EODHD_NETWORK'});}finally{clearTimeout(timeout);}}
function parseResult(r){const type=typeFor(text(r.Type)),code=text(r.Code,24).toUpperCase(),exchange=text(r.Exchange,16).toUpperCase(),currency=text(r.Currency,8);if(!type||!symbolOK(code)||!symbolOK(exchange)||!text(r.Name))return null;const ticker=code+'.'+exchange;if(!symbolOK(ticker))return null;const n=typeof r.previousClose==='string'&&r.previousClose.trim()!==''?Number(r.previousClose):r.previousClose;const price=limitNumber(n)&&validDay(r.previousCloseDate)?n:null;return {ticker,code,exchange,currency,name:text(r.Name),type,isin:/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(text(r.ISIN).toUpperCase())?text(r.ISIN).toUpperCase():'',country:text(r.Country,50),price,date:price!==null?r.previousCloseDate:null};}
async function search(req){if(req.method!=='POST')return json({error:'Método no permitido.'},405);let origin=req.headers.get('Origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Origen no permitido.'},403);if(!(req.headers.get('Content-Type')||'').includes('application/json'))return json({error:'Solicitud no válida.'},415);let body;try{const raw=await req.text();if(raw.length>2048)return json({error:'Solicitud demasiado larga.'},413);body=JSON.parse(raw);}catch{return json({error:'Solicitud no válida.'},400)}
 const key=text(body?.key,160),query=text(body?.query,100),exchange=text(body?.exchange,16).toUpperCase();if(!/^[A-Za-z0-9._-]{3,160}$/.test(key)||query.length<1||query.includes('\u0000')||(exchange&&!symbolOK(exchange)))return json({error:'Introduce una clave y un término de búsqueda válidos.'},400);
 const url=new URL('https://eodhd.com/api/search/'+encodeURIComponent(query));url.searchParams.set('api_token',key);url.searchParams.set('fmt','json');url.searchParams.set('limit','50');if(exchange)url.searchParams.set('exchange',exchange);try{const raw=await externalJSON(url);if(!Array.isArray(raw))return json({error:'El proveedor devolvió una respuesta no válida.'},502);const results=raw.map(parseResult).filter(Boolean);return json({results});}catch(e){return json({error:e.message,code:e.code||''},e.status||502);}}
// EODHD's documented daily price endpoint. No user portfolio data except symbol.
async function eodClose(req){
 if(req.method!=='POST')return json({error:'Método no permitido.'},405);
 const origin=req.headers.get('Origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Origen no permitido.'},403);
 if(!(req.headers.get('Content-Type')||'').includes('application/json'))return json({error:'Solicitud no válida.'},415);
 let body;try{const raw=await req.text();if(raw.length>1024)throw Error();body=JSON.parse(raw);}catch{return json({error:'Solicitud no válida.'},400);}
 const key=text(body?.key,160),symbol=text(body?.symbol,24).toUpperCase();
 if(!/^[A-Za-z0-9._-]{3,160}$/.test(key)||!symbolOK(symbol)||!symbol.includes('.'))return json({error:'Clave o símbolo no válidos.'},400);
 const today=new Date().toISOString().slice(0,10),from=new Date(Date.now()-14*86400000).toISOString().slice(0,10);
 const url=new URL('https://eodhd.com/api/eod/'+encodeURIComponent(symbol));url.searchParams.set('api_token',key);url.searchParams.set('fmt','json');url.searchParams.set('period','d');url.searchParams.set('from',from);url.searchParams.set('to',today);url.searchParams.set('order','d');
 try{const raw=await externalJSON(url);if(!Array.isArray(raw)||raw.length>30)throw Error('Respuesta histórica de EODHD no válida.');const rows=raw.filter(x=>validDay(x?.date)&&x.date<=today&&x.date>=from&&limitNumber(x.close)&&x.close>0).sort((a,b)=>b.date.localeCompare(a.date));if(!rows.length)return json({error:'EODHD no dispone de un cierre reciente para este símbolo.'},404);return json({price:rows[0].close,date:rows[0].date});}
 catch(e){return json({error:e.message||'No se pudo consultar el cierre.',code:e.code||''},e.status||502);}
}
// Fetch distributions with an explicit historical payment date, original amount
// and currency. No portfolio quantities, prices or broker details leave the client.
async function dividendHistory(req){
 if(req.method!=='POST')return json({error:'Método no permitido.'},405);
 const origin=req.headers.get('Origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Origen no permitido.'},403);
 if(!(req.headers.get('Content-Type')||'').includes('application/json'))return json({error:'Solicitud no válida.'},415);
 let body;try{const raw=await req.text();if(raw.length>1024)throw Error();body=JSON.parse(raw);}catch{return json({error:'Solicitud no válida.'},400);}
 const {key,symbol,from,to}=body||{},today=new Date().toISOString().slice(0,10);
 if(typeof key!=='string'||!/^[A-Za-z0-9._-]{3,160}$/.test(key)||!symbolOK(symbol)||!symbol.includes('.')||!validDay(from)||!validDay(to)||from<'1900-01-01'||from>to||to>today||Date.parse(to)-Date.parse(from)>367*86400000)return json({error:'Símbolo, clave o fechas no válidos.'},400);
 const url=new URL('https://eodhd.com/api/div/'+encodeURIComponent(symbol));url.searchParams.set('api_token',key);url.searchParams.set('fmt','json');url.searchParams.set('from',from);url.searchParams.set('to',to);
 try{
  const raw=await externalJSON(url);if(!Array.isArray(raw)||raw.length>2000)return json({error:'Respuesta de dividendos no válida.'},502);
  const items=new Map(),ambiguous=new Set();let skipped=0;
  for(const r of raw){
   if(!r||!validDay(r.date)||r.date<from||r.date>to)continue;
   if(validDay(r.paymentDate)&&r.paymentDate>to)continue; // future distributions are not stored
   const currency=r.currency==='GBp'?'GBX':typeof r.currency==='string'?r.currency.trim().toUpperCase():'';
   const amount=r.unadjustedValue;
   if(!validDay(r.paymentDate)||r.paymentDate<r.date||!/^[A-Z]{3}$/.test(currency)||typeof amount!=='number'||!Number.isFinite(amount)||amount<=0||amount>1e9){skipped++;continue;}
   const id=[r.date,r.paymentDate,currency].join('|'),item={exDate:r.date,paymentDate:r.paymentDate,currency,perShare:amount};
   if(items.has(id)&&items.get(id).perShare!==amount)ambiguous.add(id);else items.set(id,item);
  }
  for(const id of ambiguous){items.delete(id);skipped++;}
  return json({events:[...items.values()],skipped});
 }catch(e){return json({error:e.message,code:e.code||''},e.status||502);}
}
const fxCache=new Map();
const shiftDay=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
async function fxFetch(url,headers){const c=new AbortController(),t=setTimeout(()=>c.abort(),6500);try{const r=await fetch(url,{headers,redirect:'error',signal:c.signal});if(!r.ok)throw Error();const raw=await r.text();if(raw.length>150000)throw Error();return raw;}finally{clearTimeout(t);}}
async function rateFor(base,day){
 const key=base+'|'+day,cached=fxCache.get(key),now=Date.now();if(cached&&now-cached.when<900000)return cached.value;
 const first=shiftDay(day,-7),valid=(r,d)=>limitNumber(r)&&r>0&&validDay(d)&&d>=first&&d<=day;
 let value;
 try{const u=new URL('https://api.frankfurter.dev/v1/'+day);u.searchParams.set('base',base);u.searchParams.set('symbols','EUR');const r=JSON.parse(await fxFetch(u,{Accept:'application/json'}));if(r.base!==base||!valid(r.rates?.EUR,r.date))throw Error();value={rate:r.rates.EUR,date:r.date,source:'Frankfurter'};}catch{
  const u=new URL('https://data-api.ecb.europa.eu/service/data/EXR/D.'+base+'.EUR.SP00.A');u.searchParams.set('startPeriod',first);u.searchParams.set('endPeriod',day);u.searchParams.set('format','csvdata');u.searchParams.set('detail','dataonly');
  const csv=await fxFetch(u,{Accept:'text/csv'}),lines=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/),split=l=>l.split(',').map(x=>x.replace(/^"|"$/g,'').trim());const h=split(lines.shift()||'');const period=h.indexOf('TIME_PERIOD'),obs=h.indexOf('OBS_VALUE'),curr=h.indexOf('CURRENCY'),denom=h.indexOf('CURRENCY_DENOM');if([period,obs,curr,denom].some(i=>i<0))throw Error();
  const candidates=lines.map(split).filter(r=>r[curr]===base&&r[denom]==='EUR'&&r[obs]!==''&&valid(Number(r[obs]),r[period])).sort((a,b)=>b[period].localeCompare(a[period]));
  if(!candidates.length)throw Error();const x=candidates[0];value={rate:1/Number(x[obs]),date:x[period],source:'BCE'};if(!valid(value.rate,value.date))throw Error();
 }
 fxCache.set(key,{when:now,value});if(fxCache.size>1000)fxCache.delete(fxCache.keys().next().value);return value;
}
async function fx(req){
 if(req.method!=='POST')return json({error:'Método no permitido.'},405);let origin=req.headers.get('Origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Origen no permitido.'},403);let b;try{const raw=await req.text();if(raw.length>256)throw Error();b=JSON.parse(raw);}catch{return json({error:'Solicitud no válida.'},400)}
 const currency=text(b?.currency,6),day=text(b?.date,10),fraction={GBX:['GBP',0.01],GBp:['GBP',0.01],ZAC:['ZAR',0.01],ILA:['ILS',0.01]},[base,mult]=fraction[currency]||[currency,1];
 if(!validDay(day)||day<'1999-01-01'||day>new Date().toISOString().slice(0,10)||!/^[A-Z]{3}$/.test(base))return json({error:'Divisa o fecha de referencia no disponible.'},400);if(base==='EUR')return json({rate:1,date:day,source:'EUR'});
 try{const r=await rateFor(base,day);return json({...r,rate:r.rate*mult});}catch{return json({error:'No se pudo obtener un cambio de referencia para esta fecha. Puedes introducir el tipo de cambio de tu bróker.'},502);}
}
// The public Nasdaq Trader directories list primary US listings. No credentials or transactions are sent.
const US_DIRECTORY_BASE='https://www.nasdaqtrader.com/dynamic/SymDir/';
const usCache=new Map();
const catalogNorm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function parseUSDirectory(raw,file){
 const rows=raw.split(/\r?\n/),nasdaq=file==='nasdaqlisted.txt';
 const expected=nasdaq?'Symbol|Security Name|Market Category|Test Issue|':'ACT Symbol|Security Name|Exchange|CQS Symbol|ETF|';
 if(raw.length>2500000||!rows[0].startsWith(expected))throw Error('Directorio no válido');
 const exchanges={N:'NYSE',P:'NYSEARCA',A:'NYSEAMERICAN',Z:'BATS'},out=[];
 for(const line of rows.slice(1)){
  const fields=line.split('|'),code=fields[0],name=fields[1],market=nasdaq?'NASDAQ':exchanges[fields[2]],etf=fields[nasdaq?6:4],test=fields[nasdaq?3:6];
  if(!market||!name||test!=='N'||!['Y','N'].includes(etf)||!/^[A-Z][A-Z0-9]{0,9}(?:\.[A-Z])?$/.test(code))continue;
  // Do not list warrants, units, rights, bonds or other unsupported securities as equities.
  if(etf!=='Y'&&(!/common (?:stock|shares?)|ordinary shares?|depositary (?:shares?|receipts?)|depository (?:shares?|receipts?)|subordinate voting shares?|beneficial interest|capital stock|preferred (?:stock|shares?)/i.test(name)||/\b(?:warrants?|rights? to purchase|units?[, ]+each|notes? due|bonds? due)\b/i.test(name)))continue;
  out.push({code,name:text(name),market,type:/\betn\b|exchange.traded note/i.test(name)?'ETN':etf==='Y'?'ETF':'Acción'});
 }
 if(!out.length)throw Error('Directorio vacío');
 return out;
}
async function loadUSDirectory(file){
 const now=Date.now(),cached=usCache.get(file);if(cached&&now-cached.when<3600000)return cached.rows;
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8500);
 try{
  const r=await fetch(US_DIRECTORY_BASE+file,{headers:{Accept:'text/plain'},redirect:'error',signal:ctrl.signal,cf:{cacheEverything:true,cacheTtl:3600}});
  if(!r.ok||Number(r.headers.get('Content-Length'))>2500000)throw Error();
  const rows=parseUSDirectory(await r.text(),file);usCache.set(file,{when:now,rows});return rows;
 }finally{clearTimeout(timer);}
}
async function usCatalog(req){
 if(req.method!=='POST')return json({error:'Método no permitido.'},405);
 const origin=req.headers.get('Origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Origen no permitido.'},403);
 if(!(req.headers.get('Content-Type')||'').includes('application/json'))return json({error:'Solicitud no válida.'},415);
 let q;try{const raw=await req.text();if(raw.length>1024)throw Error();const v=JSON.parse(raw).query;if(typeof v!=='string'||v.length>100)throw Error();q=catalogNorm(v);if(q.length<2)throw Error();}catch{return json({error:'Introduce el nombre o símbolo del valor.'},400);}
 const settled=await Promise.allSettled(['nasdaqlisted.txt','otherlisted.txt'].map(loadUSDirectory)),usable=settled.filter(x=>x.status==='fulfilled');
 if(!usable.length)return json({error:'El directorio estadounidense no está disponible en este momento.'},502);
 const words=q.split(' '),rank=x=>catalogNorm(x.code)===q?0:catalogNorm(x.name).startsWith(q)&&x.type==='Acción'?1:catalogNorm(x.name).startsWith(q)?2:x.type==='Acción'?3:4;
 const results=usable.flatMap(x=>x.value).filter(x=>words.every(w=>catalogNorm(x.name+' '+x.code+' '+x.market).includes(w))).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name)).slice(0,40);
 return json({results,partial:usable.length!==2});
}
async function catalog(req){
 if(req.method!=='POST')return json({error:'Método no permitido.'},405);
 const origin=req.headers.get('Origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Origen no permitido.'},403);
 if(!(req.headers.get('Content-Type')||'').includes('application/json'))return json({error:'Solicitud no válida.'},415);
 let query,exchCode;try{const raw=await req.text();if(raw.length>1024)throw Error();const v=JSON.parse(raw);query=v.query;exchCode=v.exchCode||'';if(typeof query!=='string'||query.trim().length<2||query.length>100||query.includes('\u0000')||typeof exchCode!=='string'||(exchCode&&!/^[A-Z0-9]{2}$/.test(exchCode)))throw Error();}catch{return json({error:'Escribe el nombre o símbolo del valor.'},400);}
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000),isin=/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(query.trim().toUpperCase()),filters={...(exchCode?{exchCode}:{})};
 try{const r=await fetch('https://api.openfigi.com/v3/'+(isin?'mapping':'search'),{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(isin?[{idType:'ID_ISIN',idValue:query.trim().toUpperCase(),...filters}]:{query:query.trim(),marketSecDes:'Equity',...filters}),redirect:'error',signal:ctrl.signal});if(r.status===429)return json({error:'OpenFIGI ha alcanzado su límite de búsquedas gratuitas. Espera un minuto.'},429);if(!r.ok)throw Error();const response=await r.json(),v=isin?response?.[0]:response;if((v?.error||v?.warning)&&!Array.isArray(v.data))return json({data:[]});if(!Array.isArray(v?.data))throw Error();return json({data:v.data.slice(0,100).map(x=>({name:text(x.name),ticker:text(x.ticker,24),marketSector:text(x.marketSector,20),securityType:text(x.securityType,50),securityType2:text(x.securityType2,50),exchCode:text(x.exchCode,5)}))});}catch{return json({error:'No se pudo consultar el catálogo internacional. Prueba el catálogo integrado o vuelve a intentarlo.'},502);}finally{clearTimeout(timer);}
}
async function google(req){
 if(req.method!=='POST')return json({error:'Método no permitido.'},405);
 const origin=req.headers.get('Origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Origen no permitido.'},403);
 if(!(req.headers.get('Content-Type')||'').includes('application/json'))return json({error:'Solicitud no válida.'},415);
 let b;try{const raw=await req.text();if(raw.length>30000)throw Error();b=JSON.parse(raw);}catch{return json({error:'Solicitud no válida.'},400);}
 if(typeof b?.endpoint!=='string'||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{10,250}\/exec$/.test(b.endpoint)||typeof b.token!=='string'||!/^[a-f0-9]{64}$/.test(b.token))return json({error:'URL de Apps Script o clave de conexión no válida.'},400);
 const symbols=b.symbols===undefined?[]:b.symbols;if(!Array.isArray(symbols)||symbols.length>500||!symbols.every(s=>typeof s==='string'&&/^[A-Z0-9._-]{1,16}:[A-Z0-9._-]{1,32}$/.test(s)))return json({error:'Listado de símbolos no válido.'},400);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),35000);
 let stage='contacto con Google';
 try{
  let r=await fetch(b.endpoint,{method:'POST',headers:{'Content-Type':'text/plain; charset=UTF-8','Accept':'application/json'},body:JSON.stringify({token:b.token,symbols:[...new Set(symbols)]}),redirect:'manual',signal:ctrl.signal});
  if([301,302,303].includes(r.status)){
   let u;try{u=new URL(r.headers.get('Location'));}catch{return json({error:'Google devolvió una redirección sin dirección válida.',code:'GOOGLE_REDIRECT'},502);}
   if(u.protocol!=='https:'||u.hostname!=='script.googleusercontent.com'||u.port||u.username||u.password||u.pathname!=='/macros/echo')return json({error:'Comprueba que la implementación tiene acceso «Cualquiera» y que copiaste la URL /exec.'},502);
   stage='lectura de la respuesta de Google';
   r=await fetch(u.toString(),{method:'GET',headers:{Accept:'application/json'},redirect:'manual',signal:ctrl.signal});
  }
  if(!r.ok)return json({error:'Google respondió con el estado HTTP '+r.status+'. Revisa la implementación y sus permisos.',code:'GOOGLE_HTTP'},502);
  stage='lectura del contenido';
  const raw=await r.text();if(raw.length>250000)return json({error:'La respuesta de Google es demasiado grande.',code:'GOOGLE_SIZE'},502);
  let payload;try{payload=JSON.parse(raw);}catch{return json({error:'Google no devuelve JSON. Revisa la URL y los permisos de la aplicación web.'},502);}
  if(payload?.error){const reasons={'Sincronización ocupada':'La hoja está realizando otra sincronización. Inténtalo en unos segundos.','Límite de 500 símbolos':'La hoja tiene 500 símbolos. Revisa las filas de cotizaciones antiguas.','Acceso denegado':'La clave privada de BURTSA no coincide con BURTSA_TOKEN del código de Apps Script.','Ejecuta configurarBurtsa':'Ejecuta configurarBurtsa en Apps Script para vincular la hoja.','No se ha podido leer la hoja de cotizaciones':'El script no pudo leer BURTSA_COTIZACIONES. Revisa que la pestaña exista y que el proyecto esté autorizado.'};return json({error:reasons[payload.error]||'La hoja rechazó la consulta.',code:payload.error==='Acceso denegado'?'GOOGLE_AUTH':'GOOGLE_SCRIPT'},403);}
  if(!Array.isArray(payload?.quotes)||payload.quotes.length>500)return json({error:'El script no devolvió el listado de cotizaciones esperado.',code:'GOOGLE_FORMAT'},502);
  const seen=new Set(),dupes=new Set(),quotes=[];
  for(const q of payload.quotes){
   if(!q||typeof q.symbol!=='string'||!/^[A-Z0-9._-]{1,16}:[A-Z0-9._-]{1,32}$/.test(q.symbol))continue;
   if(seen.has(q.symbol)){dupes.add(q.symbol);continue;}seen.add(q.symbol);
   const tradeTime=typeof q.tradeTime==='string'&&Number.isFinite(Date.parse(q.tradeTime))&&Date.parse(q.tradeTime)<=Date.now()+60000?new Date(q.tradeTime).toISOString():null;
   quotes.push({symbol:q.symbol,price:limitNumber(q.price)?q.price:null,currency:typeof q.currency==='string'&&/^[A-Za-z]{3}$/.test(q.currency)?q.currency:'',tradeTime,delay:typeof q.delay==='number'&&Number.isFinite(q.delay)&&q.delay>=0&&q.delay<=1440?q.delay:null});
  }
  return json({quotes:quotes.filter(q=>!dupes.has(q.symbol)),retrievedAt:new Date().toISOString(),via:'servidor BURTSA',syncVersion:payload.syncVersion===2?2:1,added:Array.isArray(payload.added)?payload.added.filter(s=>typeof s==='string'&&/^[A-Z0-9._-]{1,16}:[A-Z0-9._-]{1,32}$/.test(s)):[]});
 }catch(e){const timedOut=ctrl.signal.aborted;console.warn('Google bridge: '+stage+' · '+(timedOut?'timeout':(e?.name||'error')));return json({error:timedOut?'Google tarda demasiado en responder. Prueba de nuevo en unos segundos.':'No se pudo completar el paso: '+stage+'. Puede ser un problema temporal de comunicación.',code:timedOut?'GOOGLE_TIMEOUT':'GOOGLE_NETWORK'},502);}finally{clearTimeout(timer);}
}
// Backup bridge: only the user's explicitly configured Apps Script and its backup folder.
async function driveBackup(req){
 if(req.method!=='POST')return json({error:'Método no permitido.'},405);
 const origin=req.headers.get('Origin');if(origin&&origin!==new URL(req.url).origin)return json({error:'Origen no permitido.'},403);
 if(!(req.headers.get('Content-Type')||'').includes('application/json'))return json({error:'Solicitud no válida.'},415);
 let b;try{if(Number(req.headers.get('Content-Length')||0)>16000000)throw Error();const raw=await req.text();if(raw.length>16000000)throw Error();b=JSON.parse(raw);}catch{return json({error:'Solicitud de copia no válida o demasiado grande.'},400);}
 const folderOK=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{10,160}$/.test(x);
 if(typeof b?.endpoint!=='string'||!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{10,250}\/exec$/.test(b.endpoint)||typeof b.token!=='string'||!/^[a-f0-9]{64}$/.test(b.token)||!['test','save','saveLatest','list','read'].includes(b.action))return json({error:'URL de Apps Script o clave privada no válida.'},400);
 const latestName='BURTSA-ULTIMA-COPIA.json';
 const nameOK=x=>x===latestName||typeof x==='string'&&/^BURTSA-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[a-f0-9]{16}\.json$/.test(x);
 let outgoing={token:b.token,action:b.action},expectedName='';
 if(['list','read'].includes(b.action)){
  if(!folderOK(b.folderId))return json({error:'Carpeta de copias no válida.'},400);
  outgoing.folderId=b.folderId;
  if(b.action==='list'){if(typeof b.cursor!=='string'||b.cursor.length>8192)return json({error:'Página de copias no válida.'},400);outgoing.cursor=b.cursor;}
  else{if(!folderOK(b.fileId)||!nameOK(b.name))return json({error:'Archivo de copia no válido.'},400);outgoing.fileId=b.fileId;outgoing.name=b.name;}
 }
 if(['save','saveLatest'].includes(b.action)){
  try{
   if(typeof b.body!=='string'||!folderOK(b.folderId)||typeof b.digest!=='string'||!/^[a-f0-9]{64}$/.test(b.digest))throw Error();
   const bytes=new TextEncoder().encode(b.body);if(bytes.length>8000000)return json({error:'La copia supera 8 MB; descarga el JSON manualmente.'},413);
   const v=JSON.parse(b.body),d=v?.data;
   if(v?.format!=='BURTSA Portfolio'||v.version!==1||v.mode!=='real'||!d||d.version!==1||!Array.isArray(d.purchases)||!Array.isArray(d.sales)||!Array.isArray(d.dividends)||!d.quotes||typeof d.quotes!=='object'||!v.createdAt||!Number.isFinite(Date.parse(v.createdAt))||new Date(v.createdAt).toISOString()!==v.createdAt)throw Error();
   if(d.splits!==undefined&&(!Array.isArray(d.splits)||d.splits.length>2000))throw Error();
   if(d.alerts!==undefined&&(!Array.isArray(d.alerts)||d.alerts.length>2000))throw Error();
   if(d.fxRates!==undefined&&(!d.fxRates||typeof d.fxRates!=='object'||Array.isArray(d.fxRates)||Object.keys(d.fxRates).length>100))throw Error();
   if(Object.keys(v).some(k=>!['format','version','mode','createdAt','data'].includes(k))||Object.keys(d).some(k=>!['version','purchases','sales','splits','dividends','dividendEvents','alerts','history','quotes','nativeQuotes','fxRates','marketLinks','googleLinks'].includes(k)))throw Error();
   // A deliberate final deletion may produce an empty version. The browser never sends an empty fallback on startup.
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==b.digest)throw Error();
   outgoing={...outgoing,body:b.body,digest:hash,folderId:b.folderId};expectedName=b.action==='saveLatest'?latestName:'BURTSA-'+v.createdAt.replace(/[:.]/g,'-')+'-'+hash.slice(0,16)+'.json';
  }catch{return json({error:'Copia de cartera personal no válida. No se ha enviado a Google.'},400);}
 }
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),50000);
 try{
  let r=await fetch(b.endpoint,{method:'POST',headers:{'Content-Type':'text/plain; charset=UTF-8','Accept':'application/json'},body:JSON.stringify(outgoing),redirect:'manual',signal:ctrl.signal});
  if([301,302,303].includes(r.status)){
   let u;try{u=new URL(r.headers.get('Location'));}catch{return json({error:'Google devolvió una redirección no válida.'},502);}
   if(u.protocol!=='https:'||u.hostname!=='script.googleusercontent.com'||u.port||u.username||u.password||u.pathname!=='/macros/echo')return json({error:'Revisa la URL /exec y la implementación como aplicación web con acceso Cualquiera.'},502);
   r=await fetch(u.toString(),{method:'GET',headers:{Accept:'application/json'},redirect:'manual',signal:ctrl.signal});
  }
  if(!r.ok)return json({error:'Google respondió con HTTP '+r.status+'. Revisa la implementación y sus permisos.'},502);
  const raw=await r.text();if(raw.length>(b.action==='read'?16000000:b.action==='list'?40000:8192))throw Error();let x;try{x=JSON.parse(raw);}catch{return json({error:'Google no devuelve JSON. Revisa que la aplicación web sea la de copias.'},502);}
  const errors={AUTH:'La clave privada no coincide con BURTSA_BACKUP_TOKEN.',SETUP:'Ejecuta configurarCopiasBurtsa en Apps Script y autoriza Google Drive.',SIZE:'La copia supera el límite de tamaño.',FORMAT:'El script rechazó el formato de copia.',FOLDER:'La carpeta configurada ha cambiado. Vuelve a verificar la conexión.',BUSY:'Drive está ocupado. La copia se reintentará.',DRIVE:'El script no pudo acceder a Drive. Revisa la autorización y la carpeta.',FILE:'El archivo no pertenece a la carpeta de copias o ya no existe.',INTEGRITY:'La copia no supera la comprobación de integridad.',CONFLICT:'Hay un archivo de copia única duplicado o incompatible. Revisa la carpeta de Drive: no se ha sobrescrito ningún archivo incompatible.',STALE:'La copia de Drive es más reciente. Restaura la copia actual de Drive antes de continuar.'};
  if(x?.error==='FORMAT'&&['list','read','saveLatest'].includes(b.action))return json({error:'Actualiza el script de copias a la versión 3 desde Configuración para guardar una única copia.',code:'UPGRADE'},409);
  if(x?.error)return json({error:errors[x.error]||'El script rechazó la petición.',code:Object.hasOwn(errors,x.error)?x.error:'SCRIPT'},403);
  if(x?.ok!==true||![1,2,3].includes(x.version)||!folderOK(x.folderId))return json({error:'El script no reconoce las copias de seguridad de BURTSA.'},502);
  if(b.action==='test')return json({ok:true,version:x.version,folderId:x.folderId});
  if(['list','read'].includes(b.action)){
   if(x.version<2)return json({error:'Actualiza el script de copias a la versión 3.',code:'UPGRADE'},409);
   if(x.folderId!==b.folderId)return json({error:'La carpeta configurada ha cambiado. Verifica la conexión.',code:'FOLDER'},403);
   if(b.action==='list'){
    if(!Array.isArray(x.copies)||x.copies.length>60||typeof x.cursor!=='string'||x.cursor.length>8192||x.copies.some(f=>!folderOK(f.fileId)||!nameOK(f.name)||(f.name===latestName&&(x.version!==3||typeof f.createdAt!=='string'||!Number.isFinite(Date.parse(f.createdAt))||new Date(f.createdAt).toISOString()!==f.createdAt))||!Number.isSafeInteger(f.bytes)||f.bytes<0))throw Error();
    return json({ok:true,version:x.version,folderId:x.folderId,copies:x.copies.map(f=>({fileId:f.fileId,name:f.name,bytes:f.bytes,...(f.name===latestName?{createdAt:f.createdAt}:{})})),cursor:x.cursor});
   }
   if(x.fileId!==b.fileId||x.name!==b.name||typeof x.body!=='string'||typeof x.digest!=='string'||!/^[a-f0-9]{64}$/.test(x.digest))throw Error();
   const bytes=new TextEncoder().encode(x.body);if(bytes.length>8000000)return json({error:'La copia supera 8 MB; descárgala desde Drive.',code:'SIZE'},413);
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
   const raw=JSON.parse(x.body),d=raw?.data;
   if(hash!==x.digest||raw?.format!=='BURTSA Portfolio'||raw.version!==1||raw.mode!=='real'||!d||d.version!==1||!Array.isArray(d.purchases)||!Array.isArray(d.sales)||!Array.isArray(d.dividends)||!Number.isFinite(Date.parse(raw.createdAt))||new Date(raw.createdAt).toISOString()!==raw.createdAt||(b.name===latestName?x.version!==3||x.createdAt!==raw.createdAt:b.name!=='BURTSA-'+raw.createdAt.replace(/[:.]/g,'-')+'-'+hash.slice(0,16)+'.json'))return json({error:'La copia no supera la comprobación de integridad.',code:'INTEGRITY'},422);
   return json({ok:true,version:x.version,folderId:x.folderId,fileId:x.fileId,name:x.name,body:x.body,digest:hash});
  }
  if(b.action==='saveLatest'&&x.version!==3)return json({error:'Actualiza el script de copias a la versión 3.',code:'UPGRADE'},409);
  if(x.folderId!==b.folderId||x.digest!==b.digest||x.name!==expectedName||!folderOK(x.fileId))return json({error:'Drive no ha confirmado el archivo esperado. Se conserva la copia local.'},502);
  return json({ok:true,version:x.version,folderId:x.folderId,fileId:x.fileId,name:x.name,digest:x.digest});
 }catch{return json({error:['list','read'].includes(b.action)?'No se pudo recuperar la copia de Drive. Tu cartera no se ha modificado.':'No se pudo confirmar la copia en Drive. Se conserva la copia local y se reintentará.'},502);}finally{clearTimeout(timer);}
}
const desktopWorker = {async fetch(req){const url=new URL(req.url);if(url.pathname==='/api/backup/drive')return driveBackup(req);if(url.pathname==='/api/market/us-catalog')return usCatalog(req);if(url.pathname==='/api/market/catalog')return catalog(req);if(url.pathname==='/api/market/google')return google(req);if(url.pathname==='/api/market/search')return search(req);if(url.pathname==='/api/market/eod-close')return eodClose(req);if(url.pathname==='/api/market/fx')return fx(req);if(url.pathname==='/api/market/dividends')return dividendHistory(req);if(!['GET','HEAD'].includes(req.method))return json({error:'Método no permitido.'},405);const path=url.pathname==='/'?'/index.html':url.pathname;if(Object.hasOwn(ASSETS,path)){const mime=path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'text/javascript';return new Response(req.method==='HEAD'?null:ASSETS[path],{headers:{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});}return new Response('No encontrado',{status:404});}};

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
