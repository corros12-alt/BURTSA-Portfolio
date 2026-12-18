const fs=require('node:fs'),path=require('node:path');
process.chdir(path.join(__dirname,'..'));
const read=p=>fs.readFileSync(p,'utf8');
const worker=read('src/worker.js').replace('export default {async fetch(req)','const desktopWorker = {async fetch(req)');
fs.writeFileSync('web/desktop-bridge.js',[read('src/bridge-before.js'),worker,read('src/bridge-after.js')].join('\n'));
