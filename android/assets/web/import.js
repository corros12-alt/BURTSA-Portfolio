/* Local CSV / XLSX operation import. No file contents leave the browser. */
(function(root){
'use strict';
const headers=['Tipo operación','Fecha','Símbolo','Activo','ISIN','Tipo activo','Bróker','Títulos','Precio unitario EUR','Importe bruto EUR','Comisiones EUR','Retención España EUR','Retención extranjera EUR','Divisa original','Importe original (unitario compra / bruto venta)','Cambio EUR por unidad','Fecha cambio','Origen cambio','Proveedor cambio'];
const key=s=>String(s??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases={
 type:['tipooperacion','operacion','movimiento','tipoorden'],date:['fecha','fechacompra','fechaventa','fechacobro'],ticker:['simbolo','ticker','simbolobursatil'],name:['activo','nombre','nombrevalor','valor'],isin:['isin'],asset:['tipoactivo','tipovalor','tipo'],broker:['broker','intermediario'],qty:['titulos','cantidad','acciones','numerotitulos'],price:['preciounitarioeur','preciounitario','precio','preciocompra'],gross:['importebrutoeur','importebruto','bruto','totalbruto','totalventa','importe'],fee:['comisioneseur','comision','comisiones','gastos','gastos eur','gastoseur'],domestic:['retencionespanaeur','retencionespana','retencionnacionaleur','retencionnacional','retencion'],foreign:['retencionextranjeraeur','retencionextranjera','retencionorigen'],fxCurrency:['divisaoriginal'],fxAmount:['importeoriginalunitariocomprabrutoventa'],fxRate:['cambioeurporunidad'],fxDate:['fechacambio'],fxSource:['origencambio'],fxProvider:['proveedorcambio']
};
function decodeCSV(buffer){const bytes=new Uint8Array(buffer);if(bytes[0]===255&&bytes[1]===254)return new TextDecoder('utf-16le').decode(bytes);if(bytes[0]===254&&bytes[1]===255)return new TextDecoder('utf-16be').decode(bytes);try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch(e){return new TextDecoder('windows-1252').decode(bytes);}}
function readCSV(text){
 text=String(text).replace(/^\uFEFF/,'').replace(/^sep=[;,\t]\r?\n/i,'');if(text.length>8e6)throw Error('El CSV supera el límite de tamaño.');
 // Infer delimiter from the header outside quoted text.
 const first=text.split(/\r?\n/)[0],counts={';':0,',':0,'\t':0};let inQuote=false;
 for(let i=0;i<first.length;i++){const c=first[i];if(c==='"'){if(inQuote&&first[i+1]==='"')i++;else inQuote=!inQuote;}else if(!inQuote&&c in counts)counts[c]++;}
 const sep=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];if(!counts[sep])throw Error('No se han encontrado columnas. Usa la plantilla de BURTSA.');
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 const push=()=>{row.push(cell);cell='';closed=false;};
 const finish=()=>{push();if(row.some(v=>v.trim()!==''))rows.push(row);row=[];if(rows.length>10001)throw Error('Importa un máximo de 10.000 operaciones cada vez.');};
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;}else if(c===sep)push();else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;finish();}else if(c==='"'&&!cell&&!closed)quoted=true;else if(closed){if(!/\s/.test(c))throw Error('CSV mal formado después de una celda entrecomillada.');}else cell+=c;}
 if(quoted)throw Error('Hay una celda sin cerrar en el CSV.');if(row.length||cell)finish();return rows;
}
function numeric(v,label,optional=false){
 if(v===null||v===undefined||String(v).trim()===''){if(optional)return 0;throw Error('Falta '+label+'.');}
 if(typeof v==='number'){if(!Number.isFinite(v))throw Error(label+' no válido.');return v;}
 let s=String(v).trim().replace(/[\s\u00A0€]/g,'');
 if(s.includes(',')){if(s.includes('.')){if(s.lastIndexOf(',')>s.lastIndexOf('.'))s=s.replace(/\./g,'');else s=s.replace(/,/g,'');}s=s.replace(',','.');}
 if(!/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)||!Number.isFinite(Number(s)))throw Error(label+' no válido: '+String(v).slice(0,60));return Number(s);
}
function isoDate(v,date1904=false){
 if(typeof v==='number'||/^\d{5}(?:\.\d+)?$/.test(String(v))){const n=Number(v);if(n<(date1904?0:1)||n>300000)throw Error('Fecha de Excel inválida.');if(!date1904&&Math.floor(n)===60)throw Error('Fecha de Excel inválida.');return new Date(Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:31)+(Math.floor(n)-(date1904||n<60?0:1))*86400000).toISOString().slice(0,10);}
 const s=String(v??'').trim();if(/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}.*)?$/.test(s))return s.slice(0,10);const m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');throw Error('Fecha inválida; usa AAAA-MM-DD o DD/MM/AAAA.');
}
const assetType=(v,def='Acción')=>{if(!String(v??'').trim())return def;const t=key(v);if(['accion','acciones','stock','equity'].includes(t))return 'Acción';if(['etf','fondoetf'].includes(t))return 'ETF';if(t==='etc')return 'ETC';if(t==='etn')return 'ETN';if(['cripto','criptomoneda','criptomonedas','crypto','cryptocurrency'].includes(t))return 'Cripto';throw Error('Tipo de activo no admitido (Acción, ETF, ETC, ETN o Cripto).');};
function signature(kind,row){const fields=kind==='Compra'?['ticker','date','qty','price','fee','broker']:kind==='Venta'?['ticker','date','qty','gross','fee','broker']:['ticker','date','gross','domestic','foreign','fee','broker'];return JSON.stringify([kind,...fields.map(k=>row[k]??'')]);}
function prepare(M,data,rows,{skipDuplicates=true,date1904=false}={}){
 if(!rows.length)throw Error('Archivo sin filas.');const cols=rows[0].map(key),idx={};
 for(const [field,names] of Object.entries(aliases))idx[field]=cols.findIndex(c=>names.map(key).includes(c));
 if(idx.date<0||idx.ticker<0)throw Error('No se encuentran las columnas Fecha y Símbolo. Utiliza la plantilla.');
 const next=JSON.parse(JSON.stringify(data));next.sales??=[];next.dividends??=[];
 const meta=new Map(next.purchases.map(p=>[p.ticker,p]));const seen=new Set([...next.purchases.map(x=>signature('Compra',x)),...next.sales.map(x=>signature('Venta',x)),...next.dividends.map(x=>signature('Dividendo',x))]);const plans=[],errors=[],duplicates=[];let added=0;
 for(let i=1;i<rows.length;i++){const r=rows[i];if(r.every(c=>String(c??'').trim()===''))continue;const get=f=>idx[f]>=0?r[idx[f]]??'':'';try{
 const op=key(get('type'));const kind=!op&&idx.type<0?'Compra':['compra','buy','purchase'].includes(op)?'Compra':['venta','sell','sale'].includes(op)?'Venta':['dividendo','dividend','dividendos'].includes(op)?'Dividendo':null;if(!kind)throw Error('Tipo operación debe ser Compra, Venta o Dividendo.');
 const ticker=M.ticker(get('ticker')),existing=meta.get(ticker);const common={id:M.newID(),ticker,date:isoDate(get('date'),date1904),broker:String(get('broker')).trim(),fee:numeric(get('fee'),'comisión',true)};
 const fxCurrency=M.fxCurrency(get('fxCurrency'));let converted=null;if(kind!=='Dividendo'&&fxCurrency&&fxCurrency!=='EUR'){converted=M.operationAmount(numeric(get('fxAmount'),'importe original'),fxCurrency,numeric(get('fxRate'),'cambio EUR por unidad'),common.date,{rateDate:get('fxDate')?isoDate(get('fxDate'),date1904):common.date,source:get('fxSource'),provider:get('fxProvider')});const prior=get(kind==='Compra'?'price':'gross');if(String(prior).trim()!==''&&Math.abs(numeric(prior,'importe EUR')-converted.eur)>Math.max(1e-7,Math.abs(converted.eur)*1e-9))throw Error('El importe EUR no coincide con el importe original y el cambio.');}
 let item;
 if(kind==='Compra'){item=M.validatePurchase({...common,name:String(get('name')).trim()||existing?.name||ticker,isin:String(get('isin')).trim()||existing?.isin||'',type:assetType(get('asset'),existing?.type),qty:numeric(get('qty'),'títulos'),price:converted?converted.eur:numeric(get('price'),'precio unitario'),fx:converted?.fx});}
 else if(kind==='Venta'){item=M.validateSale({...common,qty:numeric(get('qty'),'títulos'),gross:converted?converted.eur:numeric(get('gross'),'importe bruto'),fx:converted?.fx});}
 else item=M.validateDividend({...common,name:String(get('name')).trim()||existing?.name||ticker,isin:String(get('isin')).trim()||existing?.isin||'',type:assetType(get('asset'),existing?.type),gross:numeric(get('gross'),'importe bruto'),domestic:numeric(get('domestic'),'retención española',true),foreign:numeric(get('foreign'),'retención extranjera',true)});
 const sig=signature(kind,item),isDuplicate=seen.has(sig);if(isDuplicate){duplicates.push(i+1);if(skipDuplicates){plans.push({row:i+1,kind,item,skipped:true});continue;}}
 seen.add(sig);if(kind==='Compra'){next.purchases.push(item);meta.set(ticker,item);}else if(kind==='Venta')next.sales.push(item);else next.dividends.push(item);
 plans.push({row:i+1,kind,item,skipped:false});added++;
 }catch(e){errors.push({row:i+1,error:e.message});if(errors.length>=100){errors.push({row:i+1,error:'Demasiados errores; corrige el archivo y vuelve a intentarlo.'});break;}}}
 let normalized=null;if(!errors.length){try{normalized=M.normalize(next);}catch(e){errors.push({row:'—',error:e.message});}}
 return {next:normalized,plans,errors,duplicates,added};
}
// XLSX is a ZIP of XML documents. Read only the first sheet and shared strings.
function zipEntries(buffer){
 const bytes=new Uint8Array(buffer),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(bytes.length<22||bytes.length>12e6)throw Error('Archivo XLSX inválido o demasiado grande.');
 let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50&&i+22+dv.getUint16(i+20,true)===bytes.length){end=i;break;}
 if(end<0||dv.getUint16(end+4,true)||dv.getUint16(end+6,true))throw Error('No es un XLSX ZIP compatible.');
 let count=dv.getUint16(end+10,true),at=dv.getUint32(end+16,true);if(count>3000)throw Error('Demasiadas entradas en el archivo.');
 const entries=new Map(),decode=new TextDecoder();
 for(let i=0;i<count;i++){if(at+46>bytes.length||dv.getUint32(at,true)!==0x02014b50)throw Error('XLSX dañado.');const flags=dv.getUint16(at+8,true),method=dv.getUint16(at+10,true),compressed=dv.getUint32(at+20,true),size=dv.getUint32(at+24,true),n=dv.getUint16(at+28,true),x=dv.getUint16(at+30,true),c=dv.getUint16(at+32,true),offset=dv.getUint32(at+42,true);if(at+46+n+x+c>bytes.length)throw Error('XLSX dañado.');
 const name=decode.decode(bytes.subarray(at+46,at+46+n));entries.set(name,{flags,method,compressed,size,offset});at+=46+n+x+c;}
 async function read(name){const e=entries.get(name);if(!e)return null;if(e.flags&1||e.size>16e6||e.compressed>12e6||e.offset+30>bytes.length||dv.getUint32(e.offset,true)!==0x04034b50)throw Error('Entrada XLSX no compatible.');let start=e.offset+30+dv.getUint16(e.offset+26,true)+dv.getUint16(e.offset+28,true);if(start+e.compressed>bytes.length)throw Error('XLSX dañado.');const raw=bytes.slice(start,start+e.compressed);if(e.method===0){if(raw.length!==e.size)throw Error('XLSX dañado.');return decode.decode(raw);}if(e.method!==8||typeof DecompressionStream==='undefined')throw Error('Este navegador no admite XLSX comprimido. Guarda la hoja como CSV.');
 const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let total=0,chunks=[];for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>e.size||total>16e6){await reader.cancel();throw Error('Entrada XLSX demasiado grande.');}chunks.push(value);}if(total!==e.size)throw Error('XLSX dañado.');return new TextDecoder().decode(await new Blob(chunks).arrayBuffer());
 }return {entries,read};
}
function parseXML(s){if(!s||/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('XML de Excel no admitido.');const d=new DOMParser().parseFromString(s,'application/xml');if(d.getElementsByTagName('parsererror').length)throw Error('XML de Excel dañado.');return d;}
const nodes=(xml,name)=>Array.from(xml.getElementsByTagNameNS('*',name));
async function readXLSX(buffer){const z=zipEntries(buffer),book=parseXML(await z.read('xl/workbook.xml')),relations=parseXML(await z.read('xl/_rels/workbook.xml.rels')),sheet=nodes(book,'sheet').find(n=>n.getAttribute('state')!=='hidden'&&n.getAttribute('state')!=='veryHidden');if(!sheet)throw Error('No hay hojas visibles en el libro.');
 const id=sheet.getAttribute('r:id')||sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),rel=nodes(relations,'Relationship').find(n=>n.getAttribute('Id')===id);let target=rel?.getAttribute('Target')||'';target=target.startsWith('/')?target.slice(1):'xl/'+target;if(!/^xl\/worksheets\/[A-Za-z0-9_.-]+\.xml$/.test(target))throw Error('La primera hoja visible no es compatible.');
 const props=nodes(book,'workbookPr')[0],date1904=['1','true'].includes(props?.getAttribute('date1904'));const shared=await z.read('xl/sharedStrings.xml');const strings=shared?nodes(parseXML(shared),'si').map(n=>nodes(n,'t').map(t=>t.textContent).join('')):[];
 const doc=parseXML(await z.read(target)),rows=[];for(const row of nodes(doc,'row')){if(rows.length>=10001)throw Error('Importa un máximo de 10.000 operaciones.');let a=[];for(const c of nodes(row,'c')){const ref=c.getAttribute('r')||'',m=ref.match(/^([A-Z]+)\d+$/);if(!m)continue;let col=0;for(const l of m[1])col=col*26+l.charCodeAt(0)-64;col--;if(col>=100)continue;const t=c.getAttribute('t'),v=nodes(c,'v')[0]?.textContent??'';if(nodes(c,'f').length&&v==='')throw Error('La hoja contiene fórmulas sin resultado guardado. Guarda los datos como valores o CSV.');a[col]=t==='s'?(strings[Number(v)]??''):t==='inlineStr'?nodes(c,'t').map(x=>x.textContent).join(''):t==='n'||!t?(v===''?'':Number(v)):v;}
 if(a.some(v=>String(v??'').trim()!==''))rows.push(Array.from({length:a.length},(_,i)=>a[i]??''));}
 return {rows,date1904,sheet:sheet.getAttribute('name')};
}
const api={headers,decodeCSV,readCSV,prepare,isoDate,numeric,readXLSX,zipEntries};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BurtsaImport=api;
})(globalThis);
