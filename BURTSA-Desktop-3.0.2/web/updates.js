/* Updates: only public releases and exact platform assets from BURTSA's repository.
   Desktop looks for the Windows installer/portable; Android looks for the APK
   of -android. releases and installs it from inside the app (see updates-ui.js
   and the Android native bridge). No portfolio data leaves the device. */
(function(root){
'use strict';
const REPO='corros12-alt/BURTSA-Portfolio', BASE='https://github.com/'+REPO+'/releases', API='https://api.github.com/repos/'+REPO+'/releases?per_page=30';
const CURRENT='v3.1.4-desktop.1', CURRENT_ANDROID='v3.1.4-android.1';
function version(tag,platform){
 if(typeof tag!=='string')return null;
 const m=/^v(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})(?:-(desktop|android)\.([1-9]\d{0,5}))?$/.exec(tag);
 if(!m)return null;
 // Android releases always carry the -android.N suffix; a bare or -desktop
 // tag is a Windows release and must never be offered on the phone.
 if(platform==='android'&&m[4]!=='android')return null;
 if(platform==='desktop'&&m[4]==='android')return null;
 return [+m[1],+m[2],+m[3],m[5]?+m[5]:Infinity];
}
function compare(a,b){const x=version(a),y=version(b);if(!x||!y)throw Error('Versión no válida');for(let i=0;i<4;i++){if(x[i]>y[i])return 1;if(x[i]<y[i])return -1;}return 0;}
function releaseAsset(release,name){
 if(!Array.isArray(release.assets))return null;
 const url=BASE+'/download/'+release.tag_name+'/'+name;
 const a=release.assets.find(a=>a&&a.name===name&&a.state==='uploaded'&&a.browser_download_url===url&&Number.isSafeInteger(a.size)&&a.size>0);
 return a?{name,url,size:a.size,digest:typeof a.digest==='string'&&/^sha256:[0-9a-f]{64}$/i.test(a.digest)?a.digest.slice(7).toLowerCase():null}:null;
}
function newest(releases,includeBeta=true,current=CURRENT,platform='desktop'){
 if(!Array.isArray(releases))throw Error('GitHub no ha devuelto una lista de versiones válida.');
 let result=null;
 for(const r of releases){
  if(!r||r.draft!==false||typeof r.prerelease!=='boolean'||(!includeBeta&&r.prerelease)||!version(r.tag_name,platform)||compare(r.tag_name,current)<=0)continue;
  const number=r.tag_name.slice(1).split('-')[0];
  const installer=platform==='android'?null:releaseAsset(r,'BURTSA-Setup-'+number+'-Windows-x64.exe');
  const portable=platform==='android'?null:(releaseAsset(r,'BURTSA-Portable-'+number+'-Windows-x64.zip')||releaseAsset(r,'BURTSA-Portable-'+number+'-Windows-x64.7z'));
  const apk=platform==='android'?releaseAsset(r,'BURTSA-Portfolio-'+number+'-android.apk'):null;
  if(!installer&&!portable&&!apk)continue;
  const sums=platform==='android'?null:releaseAsset(r,'SHA256SUMS-BURTSA-'+number+'.txt');
  if(!result||compare(r.tag_name,result.tag)>0)result={tag:r.tag_name,number,platform,prerelease:r.prerelease,url:BASE+'/tag/'+r.tag_name,installer,portable,apk,sums,notes:typeof r.body==='string'?r.body.slice(0,8000):'',published:typeof r.published_at==='string'&&Number.isFinite(Date.parse(r.published_at))?r.published_at:null};
 }
 return result;
}
async function check(fetcher,includeBeta=true,signal,platform='desktop',current){
 const r=await fetcher('/api/desktop/relay',{method:'POST',headers:{'X-Burtsa-Request':'desktop-v2.16','X-Burtsa-Url':API,'X-Burtsa-Method':'GET','X-Burtsa-Accept':'application/json','Content-Type':'application/octet-stream'},body:'',signal,cache:'no-store',credentials:'omit'});
 if(!r.ok||r.headers.get('X-Burtsa-Status')!=='200')throw Error('No se pudo consultar GitHub. Comprueba Internet e inténtalo más tarde.');
 return newest(await r.json(),includeBeta,current||(platform==='android'?CURRENT_ANDROID:CURRENT),platform);
}
function prepareDownload(prepare){if(typeof prepare!=='function'||prepare()!==true)throw Error('La descarga se ha detenido: no se pudo verificar una copia de la cartera.');return true;}
const exports={CURRENT,CURRENT_ANDROID,API,BASE,version,compare,newest,check,prepareDownload};
if(typeof module!=='undefined'&&module.exports)module.exports=exports;else root.BurtsaUpdates=exports;
})(typeof globalThis!=='undefined'?globalThis:this);
