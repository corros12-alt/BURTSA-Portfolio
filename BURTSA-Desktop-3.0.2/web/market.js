/* Market data helpers. The API key is never included in portfolio backups. */
(function(root){'use strict';
const KEY='burtsa.market.settings.v2',SESSION_KEY='burtsa.market.key.session',LOCAL_KEY='burtsa.market.key.saved',USAGE_KEY='burtsa.market.usage.v2';
const S=root.Secrets||(typeof require==='function'?require('./secrets.js'):null)||{isEncrypted:()=>false,protect:v=>v||'',reveal:v=>v||'',get:(st,k)=>{try{return st.getItem(k)||'';}catch{return '';}},set:(st,k,v)=>st.setItem(k,v)};
const SECRET_LABEL='la clave de EODHD';
const canonicalExchange=x=>({DE:'XETRA',L:'LSE',MI:'MI',US:'US',MC:'MC',PA:'PA',AS:'AS',BR:'BR',LS:'LS',SW:'SW',F:'F',XETRA:'XETRA',LSE:'LSE',TO:'TO',CO:'CO',ST:'ST',HE:'HE',OL:'OL',VI:'VI',WAR:'WAR',IR:'IR',AT:'AT',PR:'PR',BUD:'BUD',RO:'RO',ZSE:'ZSE',AU:'AU',HK:'HK',T:'TSE',TSE:'TSE'}[x]||null);
function inferred(p){const ix=p.ticker.lastIndexOf('.');const code=ix<0?p.ticker:p.ticker.slice(0,ix),exchange=ix<0?null:canonicalExchange(p.ticker.slice(ix+1));return exchange?{code,exchange,ticker:code+'.'+exchange,isin:p.isin||'',type:p.type}:null;}
function match(results,link){const same=results.filter(x=>x.code===link.code&&x.exchange===link.exchange&&(!link.isin||x.isin===link.isin)&&(x.type===link.type||(link.isin&&x.isin===link.isin&&['ETF','ETC','ETN'].includes(x.type)&&['ETF','ETC','ETN'].includes(link.type))));return same.length===1?same[0]:null;}
// Resolve the recorded listing, never another venue or a spot/futures proxy.
// A verified catalogue ISIN fills missing legacy metadata, but never changes it.
function fallbackLink(p,data){
 const exact=root.Catalog?.exact(p),saved=data.marketLinks?.[p.ticker],derived=inferred(p),base=saved||derived;
 if(!base||saved&&derived&&(saved.code!==derived.code||saved.exchange!==derived.exchange))return null;
 const known=exact||root.Catalog?.search(p.isin||p.name).find(x=>x.ticker===p.ticker&&(!p.isin||x.isin===p.isin));
 const isin=p.isin||base.isin||known?.isin;
 if(!isin||!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin)||base.isin&&base.isin!==isin||known?.isin&&known.isin!==isin)return null;
 return {...base,isin,type:p.type,currency:known?.currency||base.currency||''};
}
function cleanLink(x){if(!x||!root.Burtsa?.validTicker(x.ticker)||!root.Burtsa?.validTicker(x.code)||!root.Burtsa?.validTicker(x.exchange)||x.ticker!==`${x.code}.${x.exchange}`||!['Acción','ETF','ETC','ETN','Cripto'].includes(x.type))return null;const isin=/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(x.isin||'')?x.isin:'';return {ticker:x.ticker,code:x.code,exchange:x.exchange,type:x.type,isin,currency:String(x.currency||'').slice(0,8),name:String(x.name||'').slice(0,100)};}
function readSettings(){let s={interval:1440,budget:20,auto:true,fallback:false,googleRelay:false,remember:false,lastAttempt:0,lastSuccess:0};try{const p=JSON.parse(localStorage.getItem(KEY)||'{}');s={interval:[60,240,720,1440].includes(p.interval)?p.interval:1440,budget:Number.isInteger(p.budget)&&p.budget>=1&&p.budget<=1000?p.budget:20,auto:p.auto!==false,fallback:p.fallback===true,googleRelay:p.googleRelay===true,remember:p.remember===true,lastAttempt:Number.isFinite(p.lastAttempt)?p.lastAttempt:0,lastSuccess:Number.isFinite(p.lastSuccess)?p.lastSuccess:0};}catch{}return s;}
function saveSettings(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch{}}
function getKey(){try{return S.get(sessionStorage,SESSION_KEY,SECRET_LABEL)||S.get(localStorage,LOCAL_KEY,SECRET_LABEL)||'';}catch{return '';}}
function saveKey(key,remember){try{sessionStorage.removeItem(SESSION_KEY);localStorage.removeItem(LOCAL_KEY);if(key){S.set(remember?localStorage:sessionStorage,remember?LOCAL_KEY:SESSION_KEY,key,SECRET_LABEL);}}catch{}}
let memoryUsage={day:'',count:0};const utcDay=()=>new Date().toISOString().slice(0,10);
function usage(){let p=memoryUsage;try{const saved=JSON.parse(localStorage.getItem(USAGE_KEY)||'null');if(saved&&saved.day===utcDay()&&Number.isInteger(saved.count)&&saved.count>=0)p=saved;}catch{}return p.day===utcDay()?p:{day:utcDay(),count:0};}
function consume(){const p=usage();if(p.count>=readSettings().budget)throw Error('Has alcanzado el límite diario configurado. Cambia el límite o espera al día siguiente.');p.count++;memoryUsage=p;try{localStorage.setItem(USAGE_KEY,JSON.stringify(p));}catch{}}
// Failure of a network connection is distinct from a denial by the data provider.
const fail=(message,code)=>Object.assign(Error(message),{code});
async function post(path,body){let r;try{r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(18000)});}catch{throw fail('No se pudo conectar con el servicio de cotizaciones.','BURTSA_NETWORK');}let payload;try{payload=await r.json();}catch{throw fail('El servicio de cotizaciones no está disponible.','BURTSA_NETWORK');}if(!r.ok||payload.error)throw fail(payload.error||'El servicio no está disponible.',payload.code||'PROVIDER_RESPONSE');return payload;}
const dayOK=d=>root.Burtsa.validDate(d);
const safeSymbol=s=>typeof s==='string'&&/^[A-Z0-9][A-Z0-9._^=-]{0,23}$/.test(s);
const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1e9;
const providerError=status=>({401:'La clave API no es válida.',403:'EODHD no permite esta consulta con tu clave o plan.',404:'EODHD no ha encontrado el valor.',429:'Límite de consultas de EODHD alcanzado.'}[status]||'EODHD respondió con HTTP '+status+'.');
function eodRequest(path,b){
 if(!/^[A-Za-z0-9._-]{3,160}$/.test(b.key||''))throw Error('Clave API no válida.');
 let endpoint,params={api_token:b.key,fmt:'json'};
 if(path==='/api/market/search'){
  if(typeof b.query!=='string'||!b.query.trim()||b.query.length>100||b.exchange&&!safeSymbol(b.exchange))throw Error('Búsqueda no válida.');
  endpoint='search/'+encodeURIComponent(b.query);params.limit='50';if(b.exchange)params.exchange=b.exchange;
 }else if(path==='/api/market/eod-close'){
  if(!safeSymbol(b.symbol)||!b.symbol.includes('.'))throw Error('Símbolo no válido.');
  endpoint='eod/'+encodeURIComponent(b.symbol);params.period='d';params.from=new Date(Date.now()-14*86400000).toISOString().slice(0,10);params.to=utcDay();params.order='d';
 }else throw Error('Consulta no admitida.');
 return {endpoint,params};
}
function parseDirect(path,raw){
 if(!Array.isArray(raw))throw fail('EODHD devolvió una respuesta inesperada.','PROVIDER_RESPONSE');
 if(path==='/api/market/eod-close'){
  const today=utcDay(),first=new Date(Date.now()-14*86400000).toISOString().slice(0,10);
  const rows=raw.filter(x=>dayOK(x?.date)&&x.date>=first&&x.date<=today&&positive(x.close)).sort((a,b)=>b.date.localeCompare(a.date));
  if(!rows.length)throw fail('EODHD no dispone de un cierre reciente para este símbolo.','PROVIDER_RESPONSE');
  return {price:rows[0].close,date:rows[0].date};
 }
 const clean=(v,n)=>String(v??'').trim().slice(0,n);
 return {results:raw.slice(0,50).flatMap(r=>{
  if(!r||typeof r!=='object')return [];
  const t=clean(r.Type,50),type=/\betc\b|exchange.traded commodit/i.test(t)?'ETC':/\betn\b|exchange.traded note/i.test(t)?'ETN':/\betf\b|exchange.traded fund/i.test(t)?'ETF':/stock|equity|ordinary share|preferred share/i.test(t)?'Acción':null;
  const code=clean(r.Code,24).toUpperCase(),exchange=clean(r.Exchange,16).toUpperCase(),ticker=code+'.'+exchange,name=clean(r.Name,100),currency=clean(r.Currency,8),isin=clean(r.ISIN,12).toUpperCase();
  if(!type||!safeSymbol(code)||!safeSymbol(exchange)||!safeSymbol(ticker)||!name)return [];
  const n=typeof r.previousClose==='string'&&r.previousClose.trim()?Number(r.previousClose):r.previousClose,price=positive(n)&&dayOK(r.previousCloseDate)&&r.previousCloseDate<=utcDay()?n:null;
  return [{ticker,code,exchange,currency,name,type,isin:/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(isin)?isin:'',price,date:price===null?null:r.previousCloseDate}];
 })};
}
async function browserEod(path,b){
 const {endpoint,params}=eodRequest(path,b),url=new URL('https://eodhd.com/api/'+endpoint);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
 let response;try{
  response=await fetch(url.toString(),{method:'GET',headers:{Accept:'application/json'},mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
 }catch{throw fail('El navegador tampoco consigue conectar con EODHD (red o permisos CORS).','EODHD_BROWSER_NETWORK');}
 if(!response.ok)throw fail(providerError(response.status),'PROVIDER_RESPONSE');
 let raw;try{const txt=await response.text();if(txt.length>150000)throw Error();raw=JSON.parse(txt);}catch{throw fail('EODHD devolvió datos no válidos.','PROVIDER_RESPONSE');}
 return parseDirect(path,raw);
}
async function marketPost(path,b){
 // An explicitly selected personal script is the primary transport. Do not retry
 // permissions or quota denials on another path.
 if(readSettings().googleRelay){
  if(!root.GoogleQuotes?.eodRelay)throw Error('Apps Script no está disponible.');
  const res=await root.GoogleQuotes.eodRelay(path,b);
  if(res.status!==200)throw fail(providerError(res.status),'PROVIDER_RESPONSE');
  return {...parseDirect(path,res.payload),transport:'tu Apps Script'};
 }
 try{return {...await post(path,b),transport:'servidor BURTSA'};}catch(e){
  if(!['BURTSA_NETWORK','EODHD_NETWORK'].includes(e.code))throw e;
 }
 try{return {...await browserEod(path,b),transport:'conexión directa'};}catch(e){
  if(e.code!=='EODHD_BROWSER_NETWORK')throw e;
  throw fail('EODHD no responde ni desde BURTSA ni desde el navegador. Prueba la conexión en Configuración; si persiste, puedes usar tu Apps Script como conexión alternativa.','EODHD_NETWORK');
 }
}
// The exact public provider listing and issuer listing were independently verified:
 // https://eodhd.com/financial-summary/PPFB.XETRA and issuer iShares IE00B4ND3602.
 // For this specific listing, avoid a second lookup and use the exact daily price endpoint.
function verifiedGoldLink(l){
 return l?.ticker==='PPFB.XETRA'&&l.code==='PPFB'&&l.exchange==='XETRA'&&l.isin==='IE00B4ND3602'&&l.currency==='EUR'&&['ETF','ETC','ETN'].includes(l.type);
}
async function testConnection(key=getKey()){
 if(!key){const r=await marketPost('/api/market/eod-close',{key:'demo',symbol:'AAPL.US'});return {transport:r.transport,example:true,date:r.date};}
 consume();const r=await marketPost('/api/market/eod-close',{key,symbol:'PPFB.XETRA'});
 if(!positive(r.price)||!dayOK(r.date))throw Error('EODHD no ofrece un cierre válido de PPFB.XETRA.');
 return {transport:r.transport,price:r.price,date:r.date};
}
async function search(query,exchange=''){const key=getKey();if(!key)throw Error('Introduce una clave de EODHD en Configuración para consultar el mercado.');consume();const r=await marketPost('/api/market/search',{key,query,exchange});if(!Array.isArray(r.results))throw Error('Respuesta inesperada del proveedor.');return r.results;}
const fallbackAttempts=new Map();
async function fallback(p,data,automatic=false){
 if(!getKey()||!readSettings().fallback)throw Error('Activa EODHD como respaldo en Configuración.');
 const l=fallbackLink(p,data);if(!l)throw Error('No hay símbolo, mercado e ISIN verificados para el respaldo.');
 const key=l.ticker+'|'+l.isin,interval=readSettings().interval*60000,prior=p.nativeQuote||p.quote;
 const last=Math.max(fallbackAttempts.get(key)||0,prior?.source==='EODHD'?Date.parse(prior.fetchedAt)||0:0);
 if(automatic&&Date.now()-last<interval)throw Error('Respaldo ya consultado; se conserva el último precio.');
 fallbackAttempts.set(key,Date.now());if(fallbackAttempts.size>1000)fallbackAttempts.delete(fallbackAttempts.keys().next().value);
 if(verifiedGoldLink(l)){
  consume();const eod=await marketPost('/api/market/eod-close',{key:getKey(),symbol:l.ticker});
  if(!positive(eod.price)||!dayOK(eod.date))throw Error('EODHD no ofrece un cierre válido de este producto.');
  const q=await convert({price:eod.price,date:eod.date,currency:'EUR'});
  if(prior&&(q.date<prior.date||q.date===prior.date&&prior.tradeTime))throw Error('El cierre de EODHD no es posterior al precio guardado.');
  return q;
 }
 const rows=await search(l.isin,l.exchange),x=match(rows,l);
 if(!x)throw Error('EODHD no identifica de forma inequívoca esta cotización por símbolo, bolsa e ISIN.');
 if(l.currency&&x.currency!==l.currency)throw Error('EODHD devuelve una divisa distinta a la de esta cotización.');
 let result=x;
 if(typeof x.price!=='number'||x.price<=0||!root.Burtsa.validDate(x.date)){
  consume();const eod=await marketPost('/api/market/eod-close',{key:getKey(),symbol:l.ticker});
  if(!eod||typeof eod.price!=='number'||eod.price<=0||!root.Burtsa.validDate(eod.date))throw Error('EODHD no ofrece un cierre válido de este producto.');
  result={...x,price:eod.price,date:eod.date};
 }
 const q=await convert(result);
 if(prior&&(q.date<prior.date||q.date===prior.date&&prior.tradeTime))throw Error('El cierre de EODHD no es posterior al precio guardado.');
 return q;
}
async function convert(x){
 if(x.price===null||typeof x.price!=='number'||!Number.isFinite(x.price)||x.price<0||!root.Burtsa.validDate(x.date)||!x.currency)throw Error('No hay cierre con precio, divisa y fecha verificables.');
 const base={date:x.date,source:'EODHD',fetchedAt:new Date().toISOString(),marketPrice:x.price,currency:x.currency};
 if(x.currency!=='EUR'){
  const native=root.Burtsa.validateNativeQuote({...base,price:null});
  try{const fx=await post('/api/market/fx',{currency:x.currency,date:x.date});if(!Number.isFinite(fx.rate)||fx.rate<=0||!root.Burtsa.validDate(fx.date)||fx.date>x.date)throw Error();const q=root.Burtsa.validateQuote({...base,price:x.price*fx.rate,fxRate:fx.rate,fxDate:fx.date,fxSource:fx.source});if(!q.source)throw Error();return q;}catch{return native;}
 }
 return root.Burtsa.validateQuote({...base,price:x.price,fxRate:1,fxDate:x.date});
}
async function dividends(symbol,from,to){const key=getKey();if(!key)throw Error('Conecta tu clave EODHD para consultar dividendos.');consume();const r=await post('/api/market/dividends',{key,symbol,from,to});if(!Array.isArray(r.events))throw Error('Respuesta de dividendos no válida.');return r;}
async function dividendFx(currency,day){if(currency==='EUR')return {rate:1,date:day,source:'EUR'};const r=await post('/api/market/fx',{currency,date:day});if(!Number.isFinite(r.rate)||r.rate<=0||!root.Burtsa.validDate(r.date)||r.date>day)throw Error('Cambio no disponible.');return r;}
// Migrate any legacy plaintext secret to encrypted storage on startup.
try{if(typeof localStorage!=='undefined'){S.get(sessionStorage,SESSION_KEY,SECRET_LABEL);S.get(localStorage,LOCAL_KEY,SECRET_LABEL);}}catch{}
const api={testConnection,browserEod,marketPost,fallback,fallbackLink,dividends,dividendFx,inferred,match,cleanLink,readSettings,saveSettings,getKey,saveKey,usage,search,convert};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Market=api;
})(globalThis);
