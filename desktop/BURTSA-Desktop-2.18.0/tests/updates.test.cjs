const assert=require('node:assert/strict');
const U=require('../web/updates.js');
function release(tag,{prerelease=true,draft=false,assetType='installer',url=null}={}){
 const number=tag.slice(1).split('-')[0];
 const name=assetType==='installer'?'BURTSA-Setup-'+number+'-Windows-x64.exe':assetType==='portable'?'BURTSA-Portable-'+number+'-Windows-x64.zip':'web.zip';
 return {tag_name:tag,prerelease,draft,body:'<script>not executable</script>',published_at:'2026-12-18T18:00:00Z',assets:[{name,state:'uploaded',size:1000,browser_download_url:url||U.BASE+'/download/'+tag+'/'+name,digest:'sha256:'+'a'.repeat(64)}]};
}
(async()=>{
 assert.equal(U.CURRENT,'v2.18.0-desktop.1');
 assert.equal(U.newest([release(U.CURRENT)],true,'v2.17.0-desktop.1').tag,U.CURRENT);
 assert.equal(U.compare('v2.18.0-desktop.10','v2.18.0-desktop.2'),1);
 assert.equal(U.compare('v2.18.0','v2.18.0-desktop.1'),1);
 assert.equal(U.compare('v2.9.9-desktop.1',U.CURRENT),-1);
 assert.equal(U.version('v2.18.0-desktop.01'),null);
 assert.equal(U.version('v2.18.0/evil'),null);
 assert.equal(U.newest([release('v2.16.2-desktop.1'),release('v2.17.0-desktop.1'),release(U.CURRENT),release('v2.19.0',{assetType:'web'})]),null);
 assert.equal(U.newest([release('v2.19.0-desktop.1',{draft:true})]),null);
 assert.equal(U.newest([release('v2.19.0-desktop.1',{url:'https://evil.invalid/foo'})]),null);
 const beta=release('v2.20.0-desktop.1'),stable=release('v2.19.0',{prerelease:false,assetType:'portable'});
 assert.equal(U.newest([stable,beta]).tag,beta.tag_name);
 assert.equal(U.newest([beta,stable],false).tag,stable.tag_name);
 const selected=U.newest([beta]);
 assert.equal(selected.installer.digest,'a'.repeat(64));assert.equal(selected.notes,beta.body);
 assert.equal(selected.installer.url,beta.assets[0].browser_download_url);
 assert.equal(U.newest([stable]).portable.name,'BURTSA-Portable-2.19.0-Windows-x64.zip');
 assert.throws(()=>U.newest({error:'rate limited'}));
 assert.throws(()=>U.prepareDownload(()=>false));
 assert.throws(()=>U.prepareDownload(()=>{throw Error('writing failed');}),/writing failed/);
 assert.equal(U.prepareDownload(()=>true),true);
 let call;
 const mock=async(path,init)=>{call={path,init};return new Response(JSON.stringify([beta]),{headers:{'X-Burtsa-Status':'200'}});};
 assert.equal((await U.check(mock)).tag,beta.tag_name);
 assert.equal(call.path,'/api/desktop/relay');assert.equal(call.init.headers['X-Burtsa-Url'],U.API);assert.equal(call.init.body,'');assert.equal(call.init.credentials,'omit');
 await assert.rejects(U.check(async()=>new Response('{}',{headers:{'X-Burtsa-Status':'403'}})));
 const invalid=release('v2.20.0-desktop.1');invalid.assets[0].state='new';assert.equal(U.newest([invalid]),null);
 console.log('Updates: numeric versions, beta/stable, draft and web rejection, exact asset URL/digest, blocked download on backup failure, read-only relay, provider failure passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
