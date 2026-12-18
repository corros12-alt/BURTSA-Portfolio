import fs from 'node:fs/promises';
import path from 'node:path';
const root=new URL('../',import.meta.url), output=new URL('dist/',root);
const files=['index.html','style.css','model.js','market.js','market-ui.js','catalog.js','google.js','google-ui.js','catalog-ui.js','fx-ui.js','sales-ui.js','fiscal.js','import.js','dividend-auto.js','extras-ui.js','backup.js','backup-ui.js','alerts-ui.js','splits-ui.js','returns.js','returns-ui.js','simulator.js','simulator-ui.js','app.js'];const assets={};
for(const f of files)assets['/'+f]=await fs.readFile(new URL('web/'+f,root),'utf8');
await fs.rm(output,{recursive:true,force:true});await fs.mkdir(new URL('server/',output),{recursive:true});
const code=await fs.readFile(new URL('worker/index.js',root),'utf8');await fs.writeFile(new URL('server/index.js',output),'const ASSETS='+JSON.stringify(assets)+';\n'+code);
console.log('Worker package built.');
