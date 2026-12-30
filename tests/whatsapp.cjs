// WhatsApp do cadastro: qualquer formato entra, número incompleto é avisado, e a tela usa a mesma regra do servidor.
//   node tests/whatsapp.cjs
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { normalizarWhatsApp } = require('../api/_whatsapp.js');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const ini = html.indexOf('function normalizarWhatsApp('), fim = html.indexOf('function mostrarWhatsApp(');
assert(ini > 0 && fim > ini, 'a tela tem a cópia da regra');
const daTela = new Function(html.slice(ini, fim) + 'return normalizarWhatsApp;')();

const certos = [
  ['(17) 99999-9999', '17999999999'], ['17999999999', '17999999999'], ['017 99999-9999', '17999999999'], ['+55 17 99999 9999', '17999999999'],
  ['55 (017) 99999.9999', '17999999999'], ['0055 17 999999999', '17999999999'], ['(17) 3235-4983', '1732354983'], ['55 99999-9999', null],
  ['(55) 99999-9999', '55999999999'], ['+351 912 345 678', '351912345678'], ['', ''], [null, ''],
];
const errados = ['99999-9999', '3235-4983', '1799999', '17 9999-9999', '10 99999-9999', '17 89999-9999', '17 99999-99999', '+1 23'];
for (const f of [normalizarWhatsApp, daTela]) {
  for (const [entrada, saida] of certos) if (saida !== null) assert.deepEqual(f(entrada), { numero: saida }, String(entrada));
  for (const e of errados) assert(/Exemplo/.test(f(e).erro || ''), 'devia avisar: ' + e);
}
console.log('PASS: WhatsApp em qualquer formato, aviso com exemplo quando falta número, mesma regra na tela e no servidor');
