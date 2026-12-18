/* Desktop updates: only public releases and exact Windows assets from BURTSA's repository. */
(function(root){
'use strict';
const REPO='corros12-alt/BURTSA-Portfolio', BASE='https://github.com/'+REPO+'/releases', API='https://api.github.com/repos/'+REPO+'/releases?per_page=30';
const CURRENT='v2.17.0-desktop.1';
function version(tag){
 if(typeof tag!=='string')return null;
 const m=/^v(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})(?:-desktop\.([1-9]\d{0,5}))?$/.exec(tag);
 return m?[+m[1],+m[2],+m[3],m[4]?+m[4]:Infinity]:null;
}
function compare(a,b){const x=version(a),y=version(b);if(!x||!y)throw Error('Versión no válida');for(let i=0;i<4;i++){if(x[i]>y[i])return 1;if(x[i]<y[i])return -1;}return 0;}
function releaseAsset(release,name){
 if(!Array.isArray(release.assets))return null;
 const url=BASE+'/download/'+release.tag_name+'/'+name;
 const a=release.assets.find(a=>a&&a.name===name&&a.state==='uploaded'&&a.browser_download_url===url&&Number.isSafeInteger(a.size)&&a.size>0);
 return a?{name,url,digest:typeof a.digest==='string'&&/^sha256:[0-9a-f]{64}$/i.test(a.digest)?a.digest.slice(7).toLowerCase():null}:null;
}
function newest(releases,includeBeta=true,current=CURRENT){
 if(!Array.isArray(releases))throw Error('GitHub no ha devuelto una lista de versiones válida.');
 let result=null;
 for(const r of releases){
  if(!r||r.draft!==false||typeof r.prerelease!=='boolean'||(!includeBeta&&r.prerelease)||!version(r.tag_name)||compare(r.tag_name,current)<=0)continue;
  const number=r.tag_name.slice(1).split('-')[0];
  const installer=releaseAsset(r,'BURTSA-Setup-'+number+'-Windows-x64.exe');
  const portable=releaseAsset(r,'BURTSA-Portable-'+number+'-Windows-x64.zip');
  if(!installer&&!portable)continue;
  const sums=releaseAsset(r,'SHA256SUMS-BURTSA-'+number+'.txt');
  if(!result||compare(r.tag_name,result.tag)>0)result={tag:r.tag_name,number,prerelease:r.prerelease,url:BASE+'/tag/'+r.tag_name,installer,portable,sums,notes:typeof r.body==='string'?r.body.slice(0,8000):'',published:typeof r.published_at==='string'&&Number.isFinite(Date.parse(r.published_at))?r.published_at:null};
 }
 return result;
}
async function check(fetcher,includeBeta=true,signal){
 const r=await fetcher('/api/desktop/relay',{method:'POST',headers:{'X-Burtsa-Request':'desktop-v2.16','X-Burtsa-Url':API,'X-Burtsa-Method':'GET','X-Burtsa-Accept':'application/json','Content-Type':'application/octet-stream'},body:'',signal,cache:'no-store',credentials:'omit'});
 if(!r.ok||r.headers.get('X-Burtsa-Status')!=='200')throw Error('No se pudo consultar GitHub. Comprueba Internet e inténtalo más tarde.');
 return newest(await r.json(),includeBeta);
}
function prepareDownload(prepare){if(typeof prepare!=='function'||prepare()!==true)throw Error('La descarga se ha detenido: no se pudo verificar una copia de la cartera.');return true;}
const exports={CURRENT,API,BASE,version,compare,newest,check,prepareDownload};
if(typeof module!=='undefined'&&module.exports)module.exports=exports;else root.BurtsaUpdates=exports;
})(typeof globalThis!=='undefined'?globalThis:this);
