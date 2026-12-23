// Campanhas compartilhadas. Só quem é membro lê ou grava.
// Cada gravação diz em qual versão se baseou: se outra pessoa gravou antes, a resposta é 409 com a versão atual.
const { randomInt } = require('node:crypto');
const { q } = require('../lib/banco');
const { rota, exigir, erro, limitar } = require('../lib/sessao');
const ID = /^[a-z0-9]{6,40}$/, LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const codigo = () => Array.from({ length: 8 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
const sai = m => ({ ...m.dados, _v: m.versao, _codigo: m.codigo });
const presentes = async id => (await q(`select u.id, u.nome, m.visto > now() - interval '12 seconds' as online from membros m join usuarios u on u.id = m.usuario_id where m.mesa_id = $1 order by u.nome`, [id]));
async function membro(id, u) { const [m] = await q('select m.* from mesas m join membros b on b.mesa_id = m.id where m.id = $1 and b.usuario_id = $2', [id, u.id]); if (!m) throw erro(404, 'Campanha não encontrada.'); return m; }

module.exports = rota(async (req, res) => {
  const u = await exigir(req), b = req.method === 'GET' ? req.query : req.body, id = String(b.id || '');
  if (id && !ID.test(id)) throw erro(400, 'Campanha inválida.');
  if (req.method === 'GET') {
    if (!id) { await q(`delete from mesas where dono = $1 and atualizado < now() - interval '180 days'`, [u.id]); return res.json({ lista: (await q('select m.* from mesas m join membros b on b.mesa_id = m.id where b.usuario_id = $1 order by m.atualizado desc limit 40', [u.id])).map(sai) }); }
    const [t] = await q('update membros set visto = now() where mesa_id = $1 and usuario_id = $2 returning 1 as ok', [id, u.id]); if (!t) throw erro(404, 'Campanha não encontrada.');
    if (b.historico) return res.json({ lista: (await q('select dados from historico where mesa_id = $1 order by n limit 1000', [id])).map(x => x.dados) });
    const [m] = await q('select * from mesas where id = $1 and versao <> $2', [id, parseInt(b.v, 10) || 0]);
    return res.json({ dados: m ? sai(m) : null, presentes: await presentes(id) });
  }
  const aba = String(b.aba || '').slice(0, 40);
  if (b.acao === 'salvar') {
    const d = b.dados; if (!d?.caso || !Array.isArray(d.pj) || !d.pj.length || d.pj.length > 12 || !d.locs || !Array.isArray(d.log) || d.id !== id) throw erro(400, 'Campanha inválida.');
    const base = parseInt(d._v, 10) || 0; delete d._v; delete d._codigo;
    if (JSON.stringify(d).length > 400000) throw erro(413, 'A campanha ficou grande demais.');
    if (!base) {
      const [n] = await q('select count(*)::int as n from mesas where dono = $1', [u.id]); if (n.n >= 20) throw erro(400, 'O limite é de 20 campanhas por pessoa. Apague uma antiga.');
      d.dono = u.id; const [m] = await q('insert into mesas (id, dono, codigo, dados) values ($1, $2, $3, $4) on conflict (id) do nothing returning *', [id, u.id, codigo(), JSON.stringify(d)]);
      if (m) { await q('insert into membros (mesa_id, usuario_id) values ($1, $2) on conflict do nothing', [id, u.id]); return res.json({ versao: m.versao, codigo: m.codigo }); }
      const at = await membro(id, u); throw erro(409, 'Outra pessoa gravou antes.', { dados: sai(at) });
    }
    const at = await membro(id, u); d.dono = at.dono;
    const [m] = await q(`update mesas set dados = $1, versao = versao + 1, atualizado = now(), ocupado_por = case when $5 then ocupado_por end, ocupado_ate = case when $5 then ocupado_ate end
      where id = $2 and versao = $3 and (ocupado_ate is null or ocupado_ate < now() or ocupado_por = $4) returning versao, codigo`, [JSON.stringify(d), id, base, aba, !!d.ocupado]);
    if (!m) throw erro(409, 'Outra pessoa agiu antes.', { dados: sai(await membro(id, u)) });
    return res.json({ versao: m.versao, codigo: m.codigo });
  }
  if (b.acao === 'trancar') {
    const at = await membro(id, u);
    const [m] = await q(`update mesas set ocupado_por = $1, ocupado_ate = now() + interval '160 seconds' where id = $2 and versao = $3 and (ocupado_ate is null or ocupado_ate < now() or ocupado_por = $1) returning 1 as ok`, [aba, id, parseInt(b.v, 10) || 0]);
    return res.json(m ? { ok: true } : { ok: false, dados: sai(at) });
  }
  if (b.acao === 'historico') { await membro(id, u); const n = parseInt(b.n, 10); if (!(n > 0 && n < 5000) || !Array.isArray(b.dados?.e) || JSON.stringify(b.dados).length > 300000) throw erro(400, 'Trecho inválido.'); await q('insert into historico values ($1, $2, $3) on conflict (mesa_id, n) do nothing', [id, n, JSON.stringify(b.dados)]); return res.json({ ok: true }); }
  if (b.acao === 'entrar') {
    await limitar('conv:' + u.id, 15);
    const [m] = await q('select id from mesas where codigo = $1', [String(b.codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '')]); if (!m) throw erro(404, 'Este código de convite não existe.');
    const [n] = await q('select count(*)::int as n from membros where mesa_id = $1 and usuario_id <> $2', [m.id, u.id]); if (n.n >= 4) throw erro(403, 'Esta campanha já tem quatro pessoas.');
    await q('insert into membros (mesa_id, usuario_id) values ($1, $2) on conflict do nothing', [m.id, u.id]); return res.json({ id: m.id });
  }
  if (b.acao === 'trocarCodigo') { const [m] = await q('update mesas set codigo = $1 where id = $2 and dono = $3 returning codigo', [codigo(), id, u.id]); if (!m) throw erro(403, 'Só quem criou a campanha troca o código.'); return res.json({ codigo: m.codigo }); }
  if (b.acao === 'apagar') { const at = await membro(id, u); if (at.dono === u.id) await q('delete from mesas where id = $1', [id]); else await q('delete from membros where mesa_id = $1 and usuario_id = $2', [id, u.id]); return res.json({ ok: true }); }
  throw erro(400, 'Ação desconhecida.');
});
