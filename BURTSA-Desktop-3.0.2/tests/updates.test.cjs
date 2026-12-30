const assert=require('node:assert/strict');
const U=require('../web/updates.js');
function release(tag,{prerelease=true,draft=false,assetType='installer',url=null}={}){
 const number=tag.slice(1).split('-')[0];
 const name=assetType==='installer'?'BURTSA-Setup-'+number+'-Windows-x64.exe':assetType==='portable'?'BURTSA-Portable-'+number+'-Windows-x64.zip':'web.zip';
 return {tag_name:tag,prerelease,draft,body:'<script>not executable</script>',published_at:'2026-12-18T18:00:00Z',assets:[{name,state:'uploaded',size:1000,browser_download_url:url||U.BASE+'/download/'+tag+'/'+name,digest:'sha256:'+'a'.repeat(64)}]};
}
(async()=>{
 assert.equal(U.CURRENT,'v3.1.4-desktop.1');
 assert.equal(U.newest([release(U.CURRENT)],true,'v2.17.0-desktop.1').tag,U.CURRENT);
 assert.equal(U.compare('v2.18.0-desktop.10','v2.18.0-desktop.2'),1);
 assert.equal(U.compare('v2.18.0','v2.18.0-desktop.1'),1);
 assert.equal(U.compare('v2.9.9-desktop.1',U.CURRENT),-1);
 assert.equal(U.version('v2.18.0-desktop.01'),null);
 assert.equal(U.version('v2.18.0/evil'),null);
 assert.equal(U.newest([release('v2.16.2-desktop.1'),release('v2.17.0-desktop.1'),release(U.CURRENT),release('v3.1.1',{assetType:'web'})]),null);
 assert.equal(U.newest([release('v3.1.1-desktop.1',{draft:true})]),null);
 assert.equal(U.newest([release('v3.1.1-desktop.1',{url:'https://evil.invalid/foo'})]),null);
 const beta=release('v3.2.0-desktop.1'),stable=release('v3.1.5',{prerelease:false,assetType:'portable'});
 assert.equal(U.newest([stable,beta]).tag,beta.tag_name);
 assert.equal(U.newest([beta,stable],false).tag,stable.tag_name);
 const selected=U.newest([beta]);
 assert.equal(selected.installer.digest,'a'.repeat(64));assert.equal(selected.notes,beta.body);
 assert.equal(selected.installer.url,beta.assets[0].browser_download_url);
 assert.equal(U.newest([stable]).portable.name,'BURTSA-Portable-3.1.5-Windows-x64.zip');
 assert.throws(()=>U.newest({error:'rate limited'}));
 assert.throws(()=>U.prepareDownload(()=>false));
 assert.throws(()=>U.prepareDownload(()=>{throw Error('writing failed');}),/writing failed/);
 assert.equal(U.prepareDownload(()=>true),true);
 let call;
 const mock=async(path,init)=>{call={path,init};return new Response(JSON.stringify([beta]),{headers:{'X-Burtsa-Status':'200'}});};
 assert.equal((await U.check(mock)).tag,beta.tag_name);
 assert.equal(call.path,'/api/desktop/relay');assert.equal(call.init.headers['X-Burtsa-Url'],U.API);assert.equal(call.init.body,'');assert.equal(call.init.credentials,'omit');
 await assert.rejects(U.check(async()=>new Response('{}',{headers:{'X-Burtsa-Status':'403'}})));
 const invalid=release('v3.2.0-desktop.1');invalid.assets[0].state='new';assert.equal(U.newest([invalid]),null);
 // Android: only -android. releases with the exact APK asset are offered;
 // Windows releases (bare or -desktop.) are never offered on the phone.
 assert.equal(U.CURRENT_ANDROID,'v3.1.4-android.1');
 const apkRelease=(tag,opts={})=>{const number=tag.slice(1).split('-')[0];const name='BURTSA-Portfolio-'+number+'-android.apk';return {tag_name:tag,prerelease:true,draft:false,body:'novedades',published_at:'2026-12-29T10:00:00Z',assets:[{name,state:'uploaded',size:900000,browser_download_url:opts.url||U.BASE+'/download/'+tag+'/'+name,digest:'sha256:'+'b'.repeat(64)}]};};
 const androidNew=apkRelease('v3.2.0-android.1');
 const picked=U.newest([release('v3.3.0-desktop.1'),release('v3.3.0'),androidNew,apkRelease('v3.1.4-android.1')],true,U.CURRENT_ANDROID,'android');
 assert.equal(picked.tag,'v3.2.0-android.1');assert.equal(picked.platform,'android');
 assert.equal(picked.apk.name,'BURTSA-Portfolio-3.2.0-android.apk');
 assert.equal(picked.apk.url,androidNew.assets[0].browser_download_url);
 assert.equal(picked.apk.digest,'b'.repeat(64));assert.equal(picked.installer,null);
 assert.equal(U.newest([apkRelease('v3.2.0-android.1',{url:'https://evil.invalid/x.apk'})],true,U.CURRENT_ANDROID,'android'),null);
 assert.equal(U.newest([release('v3.2.0-desktop.1')],true,U.CURRENT_ANDROID,'android'),null);
 assert.equal(U.newest([androidNew]),null); // desktop check ignores Android releases
 assert.equal(U.version('v3.2.0-android.1','desktop'),null);
 assert.equal(U.version('v3.2.0-desktop.1','android'),null);
 assert.equal(U.version('v3.2.0','android'),null);
 let androidCall;
 const androidMock=async(path,init)=>{androidCall={path,init};return new Response(JSON.stringify([androidNew]),{headers:{'X-Burtsa-Status':'200'}});};
 assert.equal((await U.check(androidMock,true,undefined,'android')).tag,'v3.2.0-android.1');
 assert.equal(androidCall.init.headers['X-Burtsa-Url'],U.API);
 // Portable in 7z (as published since 3.0.9) is also recognised on desktop.
 const portable7z=release('v3.2.0-desktop.1',{assetType:'web'});
 portable7z.assets=[{name:'BURTSA-Portable-3.2.0-Windows-x64.7z',state:'uploaded',size:1000,browser_download_url:U.BASE+'/download/v3.2.0-desktop.1/BURTSA-Portable-3.2.0-Windows-x64.7z',digest:null}];
 assert.equal(U.newest([portable7z]).portable.name,'BURTSA-Portable-3.2.0-Windows-x64.7z');
 console.log('Updates: numeric versions, beta/stable, draft and web rejection, exact asset URL/digest, blocked download on backup failure, read-only relay, provider failure, Android APK-only selection and 7z portable passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
