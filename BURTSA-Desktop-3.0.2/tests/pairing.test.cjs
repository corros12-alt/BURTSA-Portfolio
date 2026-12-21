'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const B=require('../web/backup.js');
const endpoint='https://script.google.com/macros/s/'+'A'.repeat(57)+'/exec';
const token='0123456789abcdef'.repeat(4);
const link=B.encodePairing({endpoint,token});
assert.match(link,/^burtsa:\/\/connect\?v=1&d=[A-Za-z0-9_-]+$/);
assert.deepEqual(B.decodePairing(link),{endpoint,token});
// Bare code (without the burtsa:// prefix) is also accepted for manual paste.
assert.deepEqual(B.decodePairing(link.split('&d=')[1]),{endpoint,token});
// Invalid codes are rejected without leaking details.
for(const bad of ['','hola','burtsa://connect?v=2&d='+link.split('&d=')[1],
 'burtsa://connect?v=1&d=xyz',
 'burtsa://connect?v=1&d='+Buffer.from(JSON.stringify({v:2,e:'A'.repeat(57),t:token})).toString('base64url'),
 'burtsa://connect?v=1&d='+Buffer.from(JSON.stringify({v:1,e:'../etc',t:token})).toString('base64url'),
 'burtsa://connect?v=1&d='+Buffer.from(JSON.stringify({v:1,e:'A'.repeat(57),t:'no-es-clave'})).toString('base64url'),
 'https://script.google.com/macros/s/'+'A'.repeat(57)+'/exec']){
 assert.throws(()=>B.decodePairing(bad),/no es válido/,bad.slice(0,40));
}
assert.throws(()=>B.encodePairing({endpoint:'https://example.com',token}),/Configura primero/);
assert.throws(()=>B.encodePairing({endpoint,token:'corta'}),/Configura primero/);
// UI wiring: pairing buttons, QR modal with password warning, manual paste and
// automatic import of the latest Drive snapshot after connecting.
const ui=fs.readFileSync(path.join(__dirname,'..','web','backup-ui.js'),'utf8');
for(const needle of ['Conectar otro dispositivo','Conectar con código','Trata este QR como una contraseña',
 'openPairing','openPairImport','connectPairing','BurtsaPairingConnect','B.LATEST','applyRestore']){
 assert.ok(ui.includes(needle),'backup-ui.js debe incluir: '+needle);
}
const html=fs.readFileSync(path.join(__dirname,'..','web','index.html'),'utf8');
assert.ok(html.includes('qrcode.js'),'index.html carga el generador QR local');
const qr=fs.readFileSync(path.join(__dirname,'..','web','qrcode.js'),'utf8');
assert.ok(qr.includes('Kazuhiko Arase')&&qr.includes('MIT'),'qrcode.js conserva atribución y licencia MIT');
console.log('Pairing code encode/decode, invalid-code rejection and QR UI wiring verified.');
