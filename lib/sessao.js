// Senhas, sessões, limite de tentativas e respostas de erro.
const { randomBytes, scrypt, timingSafeEqual, createHash } = require('node:crypto');
const { promisify } = require('node:util');
const { q } = require('./banco');
const derivar = promisify(scrypt), DIAS = 30, NOME = 'vdb_sessao';
const PARAM = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const resumo = t => createHash('sha256').update(t).digest('hex');
const erro = (status, mensagem, extra) => Object.assign(new Error(mensagem), { status, extra, publico: true });

async function cifrar(senha) { const sal = randomBytes(16); return sal.toString('hex') + ':' + (await derivar(senha, sal, 32, PARAM)).toString('hex'); }
async function confere(senha, guardada) { const [s, h] = guardada.split(':'); return timingSafeEqual(await derivar(senha, Buffer.from(s, 'hex'), 32, PARAM), Buffer.from(h, 'hex')); }

const segura = req => (req.headers['x-forwarded-proto'] || '') === 'https';
const cookie = (req, v, s) => `${NOME}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${s}${segura(req) ? '; Secure' : ''}`;
const token = req => (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(NOME + '='))?.slice(NOME.length + 1);
// No banco fica só o resumo do token: quem ler a tabela não consegue entrar na conta de ninguém.
async function abrirSessao(req, res, id) { const t = randomBytes(32).toString('base64url'); await q(`insert into sessoes values ($1, $2, now() + interval '${DIAS} days')`, [resumo(t), id]); res.setHeader('Set-Cookie', cookie(req, t, DIAS * 86400)); }
async function fecharSessao(req, res) { const t = token(req); if (t) await q('delete from sessoes where token = $1', [resumo(t)]); res.setHeader('Set-Cookie', cookie(req, '', 0)); }
async function quem(req) { const t = token(req); if (!t) return null; return (await q('select u.id, u.usuario, u.nome from sessoes s join usuarios u on u.id = s.usuario_id where s.token = $1 and s.expira > now()', [resumo(t)]))[0] || null; }
async function exigir(req) { const u = await quem(req); if (!u) throw erro(401, 'Entre na sua conta.'); return u; }

const ip = req => req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || 'local').split(',')[0].trim();
async function limitar(chave, max, minutos = 15) {
  const j = Math.floor(Date.now() / (minutos * 60000));
  const [r] = await q('insert into tentativas values ($1, $2, 1) on conflict (chave, janela) do update set n = tentativas.n + 1 returning n', [chave, j]);
  if (r.n === 1) await q('delete from tentativas where janela < $1 and chave = $2', [j, chave]);
  if (r.n > max) throw erro(429, `Muitas tentativas. Espere ${minutos} minutos.`);
}
// Envolve cada rota: recusa pedidos vindos de outros sites e não mostra detalhe interno em erro.
const rota = f => async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'GET') {
      const o = req.headers.origin; let casa = null; try { casa = o && new URL(o).host; } catch (e) { }
      if (casa !== (req.headers['x-forwarded-host'] || req.headers.host)) throw erro(403, 'Pedido recusado.');
      if (!String(req.headers['content-type'] || '').startsWith('application/json') || !req.body || typeof req.body !== 'object') throw erro(400, 'Pedido inválido.');
    }
    await f(req, res);
  } catch (e) {
    if (!e.publico) console.error(e);
    if (res.headersSent) return res.end();
    res.status(e.status || 500).json({ erro: e.publico ? e.message : e.status === 503 ? 'O servidor ainda não foi configurado.' : 'Erro no servidor.', ...e.extra });
  }
};
module.exports = { cifrar, confere, abrirSessao, fecharSessao, quem, exigir, limitar, ip, rota, erro, resumo };
