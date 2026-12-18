'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=path.join(__dirname,'..','release'),v=require('../package.json').version;
const names=['BURTSA-Setup-'+v+'-Windows-x64.exe','BURTSA-Portable-'+v+'-Windows-x64.zip'];
const values=names.map(n=>{const p=path.join(dir,n);if(fs.statSync(p).size<10_000_000)throw Error('Archivo incompleto: '+n);return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')+'  '+n;});
fs.writeFileSync(path.join(dir,'SHA256SUMS-BURTSA-'+v+'.txt'),values.join('\n')+'\n');
console.log(values.join('\n'));
