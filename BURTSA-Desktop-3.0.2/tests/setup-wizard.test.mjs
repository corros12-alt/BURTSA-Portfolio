import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Load the wizard plus the scripts it depends on, in browser order, in one
// context: the same global-scope collision class that broke 3.0.6.
const ctx = vm.createContext({ console, crypto, URL, TextEncoder, TextDecoder, btoa, atob });
ctx.globalThis = ctx;
for (const f of ['secrets.js','model.js','market.js','catalog.js','google.js','backup.js','setup-wizard.js']) {
  vm.runInContext(fs.readFileSync(new URL('../web/'+f, import.meta.url), 'utf8'), ctx, { filename: f });
}
const W = ctx.BurtsaSetupWizard;
assert.ok(W, 'wizard exposed');

// URL validation: the good case and every common paste mistake, in Spanish.
const good = 'https://script.google.com/macros/s/AKfycbx1234567890abcd/exec';
const okRes = W.validateEndpoint('  '+good+'?usp=sharing ', 'quotes');
assert.equal(okRes.ok, true); assert.equal(okRes.endpoint, good);
for (const [input, kind, other, needle] of [
  ['', 'quotes', '', 'Pega la URL'],
  ['no es una url', 'quotes', '', 'no parece una URL'],
  ['https://docs.google.com/spreadsheets/d/abc/edit', 'quotes', '', 'hoja de cálculo'],
  ['https://example.com/macros/s/AKfycbx1234567890abcd/exec', 'backup', '', 'script.google.com'],
  ['https://script.google.com/macros/s/AKfycbx1234567890abcd/dev', 'quotes', '', '/dev'],
  ['https://script.google.com/home/projects/abc/edit', 'backup', '', 'aplicación web'],
  [good, 'backup', good, 'cotizaciones'],
  [good, 'quotes', good, 'copias de Drive'],
]) {
  const r = W.validateEndpoint(input, kind, other);
  assert.equal(r.ok, false, input);
  assert.ok(r.error.includes(needle), r.error);
}

// Both wizards: 5 steps, exact Google pages, manual step explained.
for (const kind of ['quotes','backup']) {
  const steps = W.stepsFor(kind);
  assert.equal(steps.length, 5);
  assert.ok(steps[0].action.url.startsWith('https://'), kind);
  assert.ok(steps.some(s => /manual/.test(s.title) && /dueño de la cuenta/.test(s.body)), kind);
  assert.ok(steps.at(-1).body.includes('antes de guardar'), kind);
}
assert.ok(W.stepsFor('quotes')[0].action.url.includes('sheets.google.com'));
assert.ok(W.stepsFor('backup')[0].action.url.includes('script.google.com/home/projects/create'));
assert.ok(W.stepsFor('quotes').some(s => s.body.includes('configurarBurtsa')));
assert.ok(W.stepsFor('backup').some(s => s.body.includes('configurarCopiasBurtsa')));

// The code the wizard copies is the existing compatible script, with the
// locally generated key inside it and no other secret.
const token = 'a'.repeat(64);
assert.ok(ctx.GoogleQuotes.script(token).includes(token));
assert.ok(ctx.BurtsaBackup.script(token).includes(token));

// Wiring: settings card, action routing and script tag.
const app = fs.readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
assert.ok(app.includes('setupWizardCard()'));
assert.ok(app.includes('setupWizardAction(a,id)'));
const index = fs.readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
assert.ok(index.indexOf('setup-wizard.js') < index.indexOf('app.js'));

// Regression (Kepa, 3.1.1): reconnecting an existing script after
// disconnecting. Disconnect deletes the saved key, so the wizard generated
// a new one and the already-deployed script rejected it. The existing key
// typed by the user must win; a saved key is reused; only a brand-new
// script uses the generated key.
const oldKey='b'.repeat(64), genKey='c'.repeat(64);
assert.equal(JSON.stringify(W.resolveToken(oldKey,'',genKey)),JSON.stringify({ok:true,token:oldKey,source:'typed'}));
assert.equal(JSON.stringify(W.resolveToken('',oldKey,genKey)),JSON.stringify({ok:true,token:oldKey,source:'saved'}));
assert.equal(JSON.stringify(W.resolveToken('','',genKey)),JSON.stringify({ok:true,token:genKey,source:'generated'}));
assert.equal(W.resolveToken('no-es-clave','',genKey).ok,false);
// Wrong key: clear key-mismatch error, distinct from deployment advice.
for (const kind of ['quotes','backup']) {
  const auth=W.verifyError(Object.assign(new Error('La hoja rechazó la consulta.'),{code:'GOOGLE_AUTH'}),kind);
  assert.ok(auth.includes('La clave no coincide'),auth);
  assert.ok(auth.includes(kind==='backup'?'BURTSA_BACKUP_TOKEN':'BURTSA_TOKEN'),auth);
  assert.ok(!auth.includes('acceso «Cualquiera»'),auth);
  const deploy=W.verifyError(new Error('No se pudo conectar con Google Sheets.'),kind);
  assert.ok(deploy.includes('acceso «Cualquiera»'),deploy);
}
// Wiring: existing-script shortcut and key field in the verify step.
const wiz=fs.readFileSync(new URL('../web/setup-wizard.js', import.meta.url),'utf8');
assert.ok(wiz.includes('Ya tengo un script creado, usar mi clave actual'));
assert.ok(wiz.includes('name="existingToken"'));
console.log('setup-wizard ok');
