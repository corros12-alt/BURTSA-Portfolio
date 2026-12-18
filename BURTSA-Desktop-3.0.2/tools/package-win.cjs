'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..'),release=path.join(root,'release'),app=path.join(release,'win-unpacked');
const version=require('../package.json').version;
const setup=path.join(release,'BURTSA-Setup-'+version+'-Windows-x64.exe');
const zip=path.join(release,'BURTSA-Portable-'+version+'-Windows-x64.zip');
const manifest=path.join(release,'remove-files.nsh');
if(!fs.existsSync(path.join(app,'BURTSA.exe')))throw Error('Falta el ejecutable Windows.');
const entries=[];
function walk(dir){for(const x of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,x.name);if(x.isDirectory()){walk(p);entries.push('  RMDir "$INSTDIR\\'+path.relative(app,p).split(path.sep).join('\\')+'"');}else entries.push('  Delete "$INSTDIR\\'+path.relative(app,p).split(path.sep).join('\\')+'"');}}
walk(app);fs.writeFileSync(manifest,entries.join('\n')+'\n');
function run(bin,args,opts={}){const r=spawnSync(bin,args,{stdio:'inherit',...opts});if(r.status!==0)throw Error('No se pudo ejecutar '+bin+': '+(r.error?.message||r.status));}
const makensis=process.env.MAKENSIS_PATH||'makensis';
const prefix=process.platform==='win32'?'/D':'-D';
fs.rmSync(setup,{force:true});
run(makensis,[prefix+'APPDIR='+app,prefix+'OUTPUTFILE='+setup,prefix+'REMOVEFILES='+manifest,path.join(__dirname,'installer.nsi')],{cwd:__dirname});
if(fs.statSync(setup).size<10_000_000)throw Error('Instalador incompleto.');
fs.rmSync(zip,{force:true});
const seven=process.env.SEVEN_ZIP_PATH||require('7zip-bin').path7za;
run(seven,['a','-tzip','-mx=3',zip,'.'],{cwd:app});
