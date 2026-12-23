// Investigadores de cada pessoa. Todas as consultas filtram pelo usuário da sessão.
const { q } = require('../lib/banco');
const { rota, exigir, erro } = require('../lib/sessao');
const ID = /^[a-z0-9]{6,40}$/;
module.exports = rota(async (req, res) => {
  const u = await exigir(req);
  if (req.method === 'GET') return res.json({ lista: (await q('select dados from personagens where usuario_id = $1 order by atualizado desc limit 60', [u.id])).map(x => x.dados) });
  const b = req.body, id = String(b.id || b.dados?.id || ''); if (!ID.test(id)) throw erro(400, 'Investigador inválido.');
  if (b.acao === 'apagar') { await q('delete from personagens where usuario_id = $1 and id = $2', [u.id, id]); return res.json({ ok: true }); }
  const d = b.dados; if (!d?.per || !d.a || !Array.isArray(d.itens) || JSON.stringify(d).length > 40000) throw erro(400, 'Investigador inválido.');
  const [n] = await q('select count(*)::int as n from personagens where usuario_id = $1 and id <> $2', [u.id, id]); if (n.n >= 60) throw erro(400, 'O limite é de 60 investigadores por pessoa.');
  d.dono = u.id; await q('insert into personagens (usuario_id, id, dados) values ($1, $2, $3) on conflict (usuario_id, id) do update set dados = excluded.dados, atualizado = now()', [u.id, id, JSON.stringify(d)]);
  res.json({ ok: true });
});
