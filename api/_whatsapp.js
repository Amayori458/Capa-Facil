// WhatsApp em qualquer formato: "(17) 99999-9999", "017 99999-9999", "+55 17 99999 9999"… → 17999999999.
// Não adivinha: se faltar DDD ou dígito, devolve o motivo. Número de fora do Brasil só com "+" na frente.
// A tela tem uma cópia igual (index.html, normalizarWhatsApp); tests/whatsapp.cjs confere as duas.
function normalizarWhatsApp(valor) {
  const texto = String(valor || '').trim();
  let d = texto.replace(/\D/g, '');
  if (!d) return { numero: '' };
  const exemplo = ' Exemplo: (17) 99999-9999.';
  if (texto[0] === '+' && !d.startsWith('55')) return d.length >= 8 && d.length <= 15 ? { numero: d } : { erro: 'Número de fora do Brasil incompleto. Exemplo: +351 912 345 678.' };
  d = d.replace(/^0+/, '');
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2).replace(/^0+/, '');
  if (d.length < 10) return { erro: (d.length === 8 || d.length === 9 ? 'Falta o DDD.' : 'Falta número.') + exemplo };
  if (d.length > 11) return { erro: 'Tem número a mais.' + exemplo };
  if (d[1] === '0') return { erro: 'Esse DDD não existe.' + exemplo };
  if (d.length === 10 && d[2] >= '6') return { erro: 'Falta um número: celular tem 9 dígitos depois do DDD.' + exemplo };
  if (d.length === 11 && d[2] !== '9') return { erro: 'Confira o número: celular começa com 9 depois do DDD.' + exemplo };
  return { numero: d };
}
module.exports = { normalizarWhatsApp };
