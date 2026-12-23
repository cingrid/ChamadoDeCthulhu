// GET: quem está conectado. POST { acao }: cadastrar, entrar, sair, recuperar, apagar.
const { randomBytes, timingSafeEqual } = require('node:crypto');
const { q } = require('../lib/banco');
const S = require('../lib/sessao');
const FALSA = '00000000000000000000000000000000:' + '0'.repeat(64);
const texto = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const novoCodigo = () => randomBytes(10).toString('hex').toUpperCase().match(/.{4}/g).join('-');
const limpaCodigo = c => texto(c, 60).toUpperCase().replace(/[^A-F0-9]/g, '');
function senhaValida(s) { if (typeof s !== 'string' || s.length < 8 || s.length > 200) throw S.erro(400, 'A senha precisa ter 8 caracteres ou mais.'); return s; }
const igual = (a, b) => { const x = Buffer.from(S.resumo(a)), y = Buffer.from(S.resumo(b)); return timingSafeEqual(x, y); };

module.exports = S.rota(async (req, res) => {
  if (req.method === 'GET') return res.json({ usuario: await S.quem(req), codigoCadastro: !!process.env.CODIGO_CADASTRO });
  const b = req.body, usuario = texto(b.usuario, 30).toLowerCase();
  if (b.acao === 'cadastrar') {
    await S.limitar('cad:' + S.ip(req), 10);
    if (process.env.CODIGO_CADASTRO && !igual(texto(b.convite, 100), process.env.CODIGO_CADASTRO.trim())) throw S.erro(403, 'O código de cadastro não confere.');
    if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) throw S.erro(400, 'O usuário precisa ter de 3 a 30 letras sem acento, números, ponto, hífen ou sublinhado.');
    const senha = senhaValida(b.senha), nome = texto(b.nome, 40) || usuario, codigo = novoCodigo();
    const [u] = await q('insert into usuarios (usuario, nome, senha, recuperacao) values ($1, $2, $3, $4) on conflict (usuario) do nothing returning id, usuario, nome', [usuario, nome, await S.cifrar(senha), S.resumo(limpaCodigo(codigo))]);
    if (!u) throw S.erro(409, 'Este usuário já existe. Escolha outro.');
    await S.abrirSessao(req, res, u.id); return res.json({ usuario: u, recuperacao: codigo });
  }
  if (b.acao === 'entrar') {
    await S.limitar('ip:' + S.ip(req), 40); await S.limitar('ent:' + usuario, 10);
    const [u] = await q('select id, usuario, nome, senha from usuarios where usuario = $1', [usuario]);
    const ok = await S.confere(String(b.senha || '').slice(0, 200), u?.senha || FALSA);
    if (!u || !ok) throw S.erro(401, 'Usuário ou senha não conferem.');
    await q('delete from sessoes where usuario_id = $1 and expira < now()', [u.id]);
    await S.abrirSessao(req, res, u.id); return res.json({ usuario: { id: u.id, usuario: u.usuario, nome: u.nome } });
  }
  if (b.acao === 'recuperar') {
    await S.limitar('ip:' + S.ip(req), 40); await S.limitar('rec:' + usuario, 5);
    const senha = senhaValida(b.senha), codigo = novoCodigo();
    const [u] = await q('update usuarios set senha = $1, recuperacao = $2 where usuario = $3 and recuperacao = $4 returning id, usuario, nome', [await S.cifrar(senha), S.resumo(limpaCodigo(codigo)), usuario, S.resumo(limpaCodigo(b.codigo))]);
    if (!u) throw S.erro(401, 'Usuário ou código de recuperação não conferem.');
    await q('delete from sessoes where usuario_id = $1', [u.id]);
    await S.abrirSessao(req, res, u.id); return res.json({ usuario: u, recuperacao: codigo });
  }
  if (b.acao === 'sair') { await S.fecharSessao(req, res); return res.json({ ok: true }); }
  if (b.acao === 'apagar') {
    const u = await S.exigir(req); await S.limitar('apa:' + u.id, 5);
    const [d] = await q('select senha from usuarios where id = $1', [u.id]);
    if (!await S.confere(String(b.senha || '').slice(0, 200), d.senha)) throw S.erro(401, 'A senha não confere.');
    await q('delete from usuarios where id = $1', [u.id]); await S.fecharSessao(req, res); return res.json({ ok: true });
  }
  throw S.erro(400, 'Ação desconhecida.');
});
