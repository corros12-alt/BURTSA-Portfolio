'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
process.chdir(path.join(__dirname,'..'));
require('./prepare.cjs');
fs.mkdirSync('dist/server',{recursive:true});
const assets=Object.fromEntries(fs.readdirSync('web').filter(p=>/\.(js|css|html)$/.test(p)).map(p=>['/'+p,fs.readFileSync('web/'+p,'utf8')]));
fs.writeFileSync('dist/server/package.json','{"type":"module"}');
fs.writeFileSync('dist/server/index.js','const ASSETS='+JSON.stringify(assets)+';\n'+fs.readFileSync('src/worker.js','utf8'));
let failed=0;
for(const f of fs.readdirSync('tests').filter(f=>/\.test\.(cjs|mjs)$/.test(f)).sort()){
 console.log('Running '+f);
 const r=spawnSync(process.execPath,['tests/'+f],{stdio:'inherit'});
 if(r.status!==0)failed++;
}
if(failed)process.exitCode=1;else console.log('Todas las suites aprobadas.');
