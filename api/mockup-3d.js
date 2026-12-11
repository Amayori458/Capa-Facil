const crypto = require('crypto');
const { getSupabase, requireAuth, readJsonBody } = require('./_auth');

// Link do álbum em 3D para a vendedora mandar ao cliente (WhatsApp, Instagram...).
// POST (vendedora/admin): recebe os painéis da capa já cortados no editor (JPEG em data URL) e as medidas,
//   guarda no bucket público site-assets em mockup-3d/<id>/ e devolve o link /capa-3d.html?id=<id>.
// GET ?id= (público, sem login): devolve as URLs dos painéis e as medidas para o capa-3d.html montar o 3D.
// O id é aleatório (128 bits): só quem recebeu o link chega na capa. Nada do pedido ou do cliente vai junto.
const BUCKET = 'site-assets';
const PASTA = 'mockup-3d';
const PAINEL_MAX = 1.2 * 1024 * 1024;   // por painel, já em bytes do JPEG
const ID_OK = /^[A-Za-z0-9_-]{20,40}$/;

function painel(dataUrl) {
  if (dataUrl == null) return null;
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
  if (!m) throw new Error('Imagem inválida.');
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) throw new Error('Imagem inválida.');
  if (buf.length > PAINEL_MAX) throw new Error('Imagem grande demais.');
  return buf;
}
function medida(v, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error('Medidas inválidas.');
  return Math.round(n * 100) / 100;
}

module.exports = async (req, res) => {
  const supabase = getSupabase();

  if (req.method === 'GET') {
    const id = req.query && req.query.id;
    if (!id || !ID_OK.test(id)) { res.status(400).json({ error: 'Link inválido.' }); return; }
    const { data, error } = await supabase.storage.from(BUCKET).download(PASTA + '/' + id + '/info.json');
    if (error || !data) { res.status(404).json({ error: 'Esse link não existe mais.' }); return; }
    let info;
    try { info = JSON.parse(Buffer.from(await data.arrayBuffer()).toString('utf8')); } catch (e) { res.status(404).json({ error: 'Esse link não existe mais.' }); return; }
    const url = (nome) => (info.paineis && info.paineis.includes(nome) ? supabase.storage.from(BUCKET).getPublicUrl(PASTA + '/' + id + '/' + nome + '.jpg').data.publicUrl : null);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).json({
      nome: info.nome, material: 'capa', larguraCm: info.larguraCm, alturaCm: info.alturaCm, lombadaCm: info.lombadaCm,
      frente: url('frente'), tras: url('tras'), lombada: url('lombada'),
    });
    return;
  }

  if (req.method === 'POST') {
    const session = requireAuth(req, res, { roles: ['admin', 'vendedora'] });
    if (!session) return;
    const body = await readJsonBody(req);
    let arquivos, info;
    try {
      arquivos = { frente: painel(body.frente), tras: painel(body.tras), lombada: painel(body.lombada) };
      if (!arquivos.frente) throw new Error('Falta a frente da capa.');
      info = {
        v: 1,
        nome: String(body.nome || 'Seu álbum em 3D').replace(/[<>]/g, '').slice(0, 80),
        larguraCm: medida(body.larguraCm, 3, 60), alturaCm: medida(body.alturaCm, 3, 60), lombadaCm: medida(body.lombadaCm, 0.3, 15),
        paineis: Object.keys(arquivos).filter(k => arquivos[k]),
        criado_em: new Date().toISOString(),
      };
    } catch (e) { res.status(400).json({ error: e.message }); return; }
    const id = crypto.randomBytes(16).toString('base64url');
    for (const nome of info.paineis) {
      const { error } = await supabase.storage.from(BUCKET).upload(PASTA + '/' + id + '/' + nome + '.jpg', arquivos[nome], { contentType: 'image/jpeg', upsert: false });
      if (error) { res.status(500).json({ error: error.message }); return; }
    }
    const { error } = await supabase.storage.from(BUCKET).upload(PASTA + '/' + id + '/info.json', Buffer.from(JSON.stringify(info)), { contentType: 'application/json', upsert: false });
    if (error) { res.status(500).json({ error: error.message }); return; }
    res.status(200).json({ id, link: '/capa-3d.html?id=' + id });
    return;
  }

  res.status(405).json({ error: 'Método não permitido.' });
};
