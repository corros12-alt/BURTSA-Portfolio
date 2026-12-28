/* Google Finance bridge: only symbols and quote metadata, never transaction data. */
(function(root){
'use strict';
const SETTINGS='burtsa.google.settings.v21', TOKEN='burtsa.google.token.v21', PROVIDER='burtsa.market.provider.v21';
const S=root.Secrets||(typeof require==='function'?require('./secrets.js'):null)||{isEncrypted:()=>false,protect:v=>v||'',reveal:v=>v||'',get:(st,k)=>{try{return st.getItem(k)||'';}catch{return '';}},set:(st,k,v)=>st.setItem(k,v)};
const SECRET_LABEL='la clave de Google Finance',ENDPOINT_LABEL='la URL de Google Finance';
const symbolOK=s=>typeof s==='string'&&/^[A-Z0-9._-]{1,16}:[A-Z0-9._-]{1,32}$/.test(s);
const endpointOK=s=>typeof s==='string'&&/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{10,250}\/exec$/.test(s);
const tokenOK=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const read=(k,storage=localStorage)=>{try{return storage.getItem(k)||'';}catch{return '';}};
function settings(){let p={};try{p=JSON.parse(read(SETTINGS)||'{}')||{};}catch{}const endpoint=S.reveal(p.endpoint,ENDPOINT_LABEL);if(endpointOK(endpoint)&&!S.isEncrypted(p.endpoint)){try{localStorage.setItem(SETTINGS,JSON.stringify({...p,endpoint:S.protect(endpoint,ENDPOINT_LABEL)}));}catch{}}return {endpoint:endpointOK(endpoint)?endpoint:'',interval:[1,5,10,15,30].includes(p.interval)?p.interval:15,auto:p.auto!==false,remember:p.remember===true,lastAttempt:Number.isFinite(p.lastAttempt)?p.lastAttempt:0,lastSuccess:Number.isFinite(p.lastSuccess)?p.lastSuccess:0,authRejected:p.authRejected===true};}
function save(s){localStorage.setItem(SETTINGS,JSON.stringify({...s,endpoint:S.protect(s.endpoint||'',ENDPOINT_LABEL)}));}
function token(){try{return S.get(sessionStorage,TOKEN,SECRET_LABEL)||S.get(localStorage,TOKEN,SECRET_LABEL)||'';}catch{return '';}}
function saveToken(t,remember){if(!t){sessionStorage.removeItem(TOKEN);localStorage.removeItem(TOKEN);return;}const target=remember?localStorage:sessionStorage,other=remember?sessionStorage:localStorage;S.set(target,TOKEN,t,SECRET_LABEL);other.removeItem(TOKEN);}
// In an existing connection a missing secret must never generate a replacement.
function draftToken(existingEndpoint,saved,draft='',generate=newToken){return tokenOK(saved)?saved:existingEndpoint?'':tokenOK(draft)?draft:generate();}
function connectionState(s=settings(),t=token()){return !endpointOK(s.endpoint)?'new':!tokenOK(t)?'missing':s.authRejected?'rejected':'configured';}
function newToken(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');}
function provider(){const x=read(PROVIDER);return ['google','eodhd','manual'].includes(x)?x:root.Market.getKey()?'eodhd':'google';}
function select(x){if(['google','eodhd','manual'].includes(x))localStorage.setItem(PROVIDER,x);}
function link(p,data){if(symbolOK(data.googleLinks?.[p.ticker]))return data.googleLinks[p.ticker];const exact=root.Catalog?.exact(p);if(exact)return exact.googleSymbol;const l=data.marketLinks?.[p.ticker]||root.Market.inferred(p);if(!l){const i=p.ticker.lastIndexOf('.'),ex={ICE:'ICE',RIG:'RSE',TAL:'TAL',VIL:'VSE',IS:'IST'}[p.ticker.slice(i+1)];return i>0&&ex&&symbolOK(ex+':'+p.ticker.slice(0,i))?ex+':'+p.ticker.slice(0,i):'';}const ex={MC:'BME',XETRA:'ETR',F:'FRA',PA:'EPA',AS:'AMS',BR:'EBR',LS:'ELI',LSE:'LON',MI:'BIT',SW:'SWX',TO:'TSE',VI:'VIE',HE:'HEL',ST:'STO',CO:'CPH',WAR:'WSE',AU:'ASX',HK:'HKG',TSE:'TYO'}[l.exchange];return ex&&symbolOK(ex+':'+l.code)?ex+':'+l.code:'';}
function table(symbols,sep=';'){return [['Símbolo','Precio','Divisa','Última negociación','Retraso (min)'],...[...new Set(symbols.filter(symbolOK))].sort().map((s,i)=>[s,...['price','currency','tradetime','datadelay'].map(a=>'=GOOGLEFINANCE(A'+(i+2)+sep+'"'+a+'")')])].map(r=>r.join('\t')).join('\n');}
function script(t){
if(!tokenOK(t))throw Error('Genera una clave válida primero.');
return `// BURTSA: utilizar SOLO en una hoja nueva, sin datos personales.
const BURTSA_TOKEN = "${t}";
const BURTSA_TAB = "BURTSA_COTIZACIONES";
function configurarBurtsa() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(BURTSA_TAB) || ss.insertSheet(BURTSA_TAB);
  sheet.getRange("A1:E1").setValues([["Símbolo","Precio","Divisa","Última negociación","Retraso (min)"]]);
  sheet.setFrozenRows(1);
  sheet.getRange("D2:D").setNumberFormat("yyyy-mm-dd hh:mm:ss");
  PropertiesService.getScriptProperties().setProperty("BURTSA_SHEET_ID", ss.getId());
}
// Agrega exclusivamente filas nuevas con símbolos y fórmulas. Nunca borra filas.
function sincronizarBurtsa(ss, sheet, symbols) {
  if (!Array.isArray(symbols) || symbols.length === 0) return [];
  const desired = [...new Set(symbols.filter(s => typeof s === "string" && /^[A-Z0-9._-]{1,16}:[A-Z0-9._-]{1,32}$/.test(s)))].slice(0,500);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) throw new Error("BURTSA_BUSY");
  try {
    let last = Math.max(1,sheet.getLastRow());
    const previous = last>1 ? sheet.getRange(2,1,Math.min(last-1,500),1).getValues().map(r => String(r[0]).trim().toUpperCase()) : [];
    const missing = desired.filter(s => !previous.includes(s));
    if (!missing.length) return [];
    if (last+missing.length>501) throw new Error("BURTSA_LIMIT");
    if (sheet.getMaxRows()<last+missing.length) sheet.insertRowsAfter(sheet.getMaxRows(),last+missing.length-sheet.getMaxRows());
    // Reutiliza el separador de una fórmula existente o el de la configuración regional.
    const sample = last>1 ? sheet.getRange("C2").getFormula() : "";
    const locale = ss.getSpreadsheetLocale().replace("_","-");
    let sep = sample.includes(";") ? ";" : sample.includes(",") ? "," : new Intl.NumberFormat(locale).format(1.1).includes(",") ? ";" : ",";
    function formulas(s,n,separator){return [s,...["price","currency","tradetime","datadelay"].map(a => '=GOOGLEFINANCE(A'+n+separator+'"'+a+'")')];}
    const start=last+1,range=sheet.getRange(start,1,missing.length,5);
    range.setValues(missing.map((s,i)=>formulas(s,start+i,sep)));
    sheet.getRange(start,4,missing.length,1).setNumberFormat("yyyy-mm-dd hh:mm:ss");
    SpreadsheetApp.flush();
    // Una configuración regional distinta puede requerir el separador alternativo.
    const shown=sheet.getRange(start,2,missing.length,4).getDisplayValues();
    if(shown.some(r=>r.some(v=>/^#(?:¡?ERROR!?|¡?ERREUR!?)$/i.test(v)))){
      sep=sep===";"?",":";";
      range.setValues(missing.map((s,i)=>formulas(s,start+i,sep)));
      SpreadsheetApp.flush();
    }
    return missing;
  } finally { lock.releaseLock(); }
}
// Optional EODHD bridge. Only the authenticated owner's requests may call it.
function consultarEodhdBurtsa(body) {
  const key=body.key, kind=body.kind;
  if (typeof key!=="string" || !/^[A-Za-z0-9._-]{3,160}$/.test(key)) return {eodhd:true,status:400};
  let path="", args=["api_token="+encodeURIComponent(key),"fmt=json"];
  if (kind==="search") {
    if(typeof body.query!=="string"||!body.query.trim()||body.query.length>100||typeof body.exchange!=="string"||!/^([A-Z0-9._-]{1,16})?$/.test(body.exchange))return {eodhd:true,status:400};
    path="search/"+encodeURIComponent(body.query);args.push("limit=50");if(body.exchange)args.push("exchange="+encodeURIComponent(body.exchange));
  } else if (kind==="close") {
    if(typeof body.symbol!=="string"||! /^[A-Z0-9][A-Z0-9._=-]{0,23}$/.test(body.symbol)||!body.symbol.includes("."))return {eodhd:true,status:400};
    path="eod/"+encodeURIComponent(body.symbol);args.push("period=d","order=d","from="+new Date(Date.now()-14*86400000).toISOString().slice(0,10),"to="+new Date().toISOString().slice(0,10));
  } else return {eodhd:true,status:400};
  try {
    const response=UrlFetchApp.fetch("https://eodhd.com/api/"+path+"?"+args.join("&"),{method:"get",muteHttpExceptions:true,followRedirects:false,headers:{Accept:"application/json"}});
    const status=response.getResponseCode();
    if(status!==200)return {eodhd:true,status:status};
    const raw=response.getContentText();
    if(raw.length>150000)return {eodhd:true,status:502};
    return {eodhd:true,status:200,payload:JSON.parse(raw)};
  } catch(err){return {eodhd:true,status:502,network:true};}
}
// Run once in the Apps Script editor to authorize outbound requests.
// It uses only the public demo token and sends no personal data.
function autorizarCotizacionesBurtsa() {
  const r=UrlFetchApp.fetch("https://eodhd.com/api/eod/AAPL.US?api_token=demo&fmt=json&from="+new Date(Date.now()-7*86400000).toISOString().slice(0,10),{muteHttpExceptions:true,followRedirects:false});
  return r.getResponseCode();
}
function doPost(e) {
  function json(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.token !== BURTSA_TOKEN) return json({error:"Acceso denegado"});
    if(body.action==="eodhd")return json(consultarEodhdBurtsa(body));
    const id = PropertiesService.getScriptProperties().getProperty("BURTSA_SHEET_ID");
    if (!id) return json({error:"Ejecuta configurarBurtsa"});
    const ss = SpreadsheetApp.openById(id);
    const sheet = ss.getSheetByName(BURTSA_TAB);
    const added = sincronizarBurtsa(ss,sheet,body.symbols);
    const n = Math.min(500, sheet.getLastRow()-1);
    const rows = n > 0 ? sheet.getRange(2,1,n,5).getValues() : [];
    const quotes = rows.map(r => ({
      symbol:String(r[0]).trim().toUpperCase(),
      price:typeof r[1]==="number" ? r[1] : null,
      currency:typeof r[2]==="string" ? r[2] : "",
      tradeTime:r[3] instanceof Date && !isNaN(r[3]) ? r[3].toISOString() : null,
      delay:typeof r[4]==="number" ? r[4] : null
    })).filter(r => /^[A-Z0-9._-]{1,16}:[A-Z0-9._-]{1,32}$/.test(r.symbol));
    return json({quotes:quotes,syncVersion:2,added:added});
  } catch (err) { return json({error:err.message==="BURTSA_BUSY"?"Sincronización ocupada":err.message==="BURTSA_LIMIT"?"Límite de 500 símbolos":"No se ha podido leer la hoja de cotizaciones"}); }
}
`;
}
async function post(path,body,timeout=25000){let r;try{r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body),signal:AbortSignal.timeout(timeout)});}catch{throw Error('No se pudo conectar con Google Sheets.');}let p;try{p=await r.json();}catch{throw Error('Respuesta inesperada del servicio.');}if(!r.ok||p.error)throw Object.assign(Error(p.error||'El servicio no está disponible.'),{code:p.code||''});return p;}
const scriptErrors={'Sincronización ocupada':'La hoja está realizando otra sincronización. Inténtalo en unos segundos.','Límite de 500 símbolos':'La hoja tiene 500 símbolos. Revisa las filas de cotizaciones antiguas.','Acceso denegado':'La clave privada de BURTSA no coincide con BURTSA_TOKEN del código de Apps Script.','Ejecuta configurarBurtsa':'Ejecuta configurarBurtsa en Apps Script para vincular la hoja.','No se ha podido leer la hoja de cotizaciones':'El script no pudo leer BURTSA_COTIZACIONES. Revisa que la pestaña exista y que el proyecto esté autorizado.'};
function normalizeResponse(payload){
 const fail=(msg,code)=>{throw Object.assign(Error(msg),{scriptResponse:true,code});};
 if(payload?.error)fail(scriptErrors[payload.error]||'La hoja rechazó la consulta.',payload.error==='Acceso denegado'?'GOOGLE_AUTH':'GOOGLE_SCRIPT');
 if(!Array.isArray(payload?.quotes)||payload.quotes.length>500)throw Error('Respuesta inesperada de Apps Script.');
 const seen=new Set(),dupes=new Set(),quotes=[];
 for(const q of payload.quotes){
  if(!q||!symbolOK(q.symbol))continue;
  if(seen.has(q.symbol)){dupes.add(q.symbol);continue;}seen.add(q.symbol);
  const tradeTime=typeof q.tradeTime==='string'&&Number.isFinite(Date.parse(q.tradeTime))&&Date.parse(q.tradeTime)<=Date.now()+60000?new Date(q.tradeTime).toISOString():null;
  quotes.push({symbol:q.symbol,price:typeof q.price==='number'&&Number.isFinite(q.price)&&q.price>=0&&q.price<=1e9?q.price:null,currency:typeof q.currency==='string'&&/^[A-Za-z]{3}$/.test(q.currency)?q.currency:'',tradeTime,delay:typeof q.delay==='number'&&Number.isFinite(q.delay)&&q.delay>=0&&q.delay<=1440?q.delay:null});
 }
 return {quotes:quotes.filter(q=>!dupes.has(q.symbol)),retrievedAt:new Date().toISOString(),via:'conexión directa',syncVersion:payload.syncVersion===2?2:1,added:Array.isArray(payload.added)?payload.added.filter(symbolOK):[]};
}
async function direct(endpoint,t,symbols=[]){
 // A simple POST avoids an OPTIONS preflight, which Apps Script does not implement.
 // No Google cookies are used; the secret stays in the POST body.
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({token:t,symbols}),mode:'cors',credentials:'omit',redirect:'follow',cache:'no-store',signal:AbortSignal.timeout(25000)});
 if(!r.ok)throw Error('Google respondió con HTTP '+r.status);
 const raw=await r.text();if(raw.length>250000)throw Error('Respuesta demasiado grande');
 return normalizeResponse(JSON.parse(raw));
}
async function fetchQuotes(symbols=[],candidate=null){
 symbols=[...new Set(symbols.filter(symbolOK))].slice(0,500);
 const s=candidate||settings(),t=candidate?candidate.token:token();
 if(!endpointOK(s.endpoint)||!tokenOK(t))throw Error('Configura primero la conexión con Google Sheets.');
 try{return await direct(s.endpoint,t,symbols);}catch(e){if(e.scriptResponse)throw e;}
 // Some browsers reject Google's cross-origin response; use the existing server bridge.
 try{return await post('/api/market/google',{endpoint:s.endpoint,token:t,symbols},42000);}catch(e){if(e.code==='GOOGLE_AUTH')throw e;throw Object.assign(Error(e.message+' Si persiste, abre Apps Script → Ejecuciones y comprueba si aparece doPost.'),{code:e.code});}
}
// Explicitly enabled in Market settings. No EODHD key is stored in the user's script or sheet.
async function eodRelay(path,b){
 const s=settings(),t=token();
 if(connectionState(s,t)!=='configured')throw Error('Conecta tu Google Sheets para usar Apps Script como conexión alternativa.');
 let action={action:'eodhd',token:t,key:b.key};
 if(path==='/api/market/search')action={...action,kind:'search',query:b.query,exchange:b.exchange||''};
 else if(path==='/api/market/eod-close')action={...action,kind:'close',symbol:b.symbol};
 else throw Error('Consulta no admitida mediante Apps Script.');
 let r;
 try{r=await fetch(s.endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(action),mode:'cors',credentials:'omit',redirect:'follow',cache:'no-store',signal:AbortSignal.timeout(25000),referrerPolicy:'no-referrer'});}catch{throw Error('No se pudo conectar con tu Apps Script. Comprueba su URL y autorización.');}
 if(!r.ok)throw Error('Apps Script respondió con HTTP '+r.status+'.');
 let payload;try{const raw=await r.text();if(raw.length>170000)throw Error();payload=JSON.parse(raw);}catch{throw Error('Tu Apps Script no devuelve una respuesta válida.');}
 if(payload.error==='Acceso denegado')throw Error('La clave privada de Google Sheets no coincide con BURTSA_TOKEN.');
 if(payload.eodhd!==true)throw Error('Tu Apps Script todavía utiliza el código V2.2. Copia el código V2.3 y actualiza la implementación.');
 if(payload.network)throw Error('Apps Script no puede conectar con EODHD. Comprueba que has ejecutado autorizarCotizacionesBurtsa y aceptado los permisos.');
 if(!Number.isInteger(payload.status)||payload.status<100||payload.status>599)throw Error('Respuesta inesperada de Apps Script.');
 return payload;
}
async function convert(q,fetchedAt,cache=new Map()){
 // Los pares CURRENCY:<cripto>EUR pueden no devolver el atributo currency
 // (solo el precio está documentado): la divisa va en el propio símbolo.
 const pairCurrency=typeof q?.symbol==='string'?(q.symbol.match(/^CURRENCY:[A-Z0-9]{2,10}(EUR|USD|GBP|CHF|JPY)$/)||[])[1]||'':'';
 const currency=q?.currency||pairCurrency;
 if(!q||typeof q.price!=='number'||!Number.isFinite(q.price)||q.price<0||!currency)throw Error('La hoja no devuelve un precio y una divisa válidos.');
 const day=q.tradeTime?q.tradeTime.slice(0,10):fetchedAt.slice(0,10),base={date:day,source:'Google Finance',fetchedAt,marketPrice:q.price,currency,tradeTime:q.tradeTime,delay:q.delay};
 let rate=1,fxDate=day;
 if(currency!=='EUR'){
  const native=root.Burtsa.validateNativeQuote({...base,price:null});
  const k=currency+'|'+day;
  try{if(!cache.has(k))cache.set(k,post('/api/market/fx',{currency,date:day}));const fx=await cache.get(k);rate=fx.rate;fxDate=fx.date;if(!Number.isFinite(rate)||rate<=0||!root.Burtsa.validDate(fxDate)||fxDate>day)throw Error('Cambio no válido.');const converted=root.Burtsa.validateQuote({...base,price:q.price*rate,fxRate:rate,fxDate,fxSource:fx.source});if(!converted.source)throw Error('Conversión no válida.');return converted;}catch{return native;}
 }
 return root.Burtsa.validateQuote({...base,price:q.price,fxRate:rate,fxDate});
}
// Migrate any legacy plaintext secret to encrypted storage on startup.
try{if(typeof localStorage!=='undefined'){S.get(sessionStorage,TOKEN,SECRET_LABEL);S.get(localStorage,TOKEN,SECRET_LABEL);settings();}}catch{}
const api={eodRelay,symbolOK,endpointOK,tokenOK,settings,save,token,saveToken,newToken,draftToken,connectionState,provider,select,link,table,script,fetchQuotes,convert,normalizeResponse,direct};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoogleQuotes=api;
})(globalThis);
