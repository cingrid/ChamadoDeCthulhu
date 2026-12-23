// Narrador. A chave da API fica só aqui. O pedido é montado no servidor, com a campanha gravada no banco.
const { q } = require('../lib/banco');
const { rota, exigir, erro } = require('../lib/sessao');
Object.assign(globalThis, require('../public/regras.js'), require('../public/cenas.js'));
const N = require('../public/narrador.js');
const texto = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const somar = (quem, n) => q(`insert into uso values ($1, current_date, $2) on conflict (quem, dia) do update set n = greatest(0, uso.n + $2) returning n`, [quem, n]);

module.exports = rota(async (req, res) => {
  if (req.method !== 'POST') throw erro(405, 'Use POST.');
  const u = await exigir(req), b = req.body, id = texto(b.mesa, 40), chave = process.env.ANTHROPIC_API_KEY;
  if (!chave) throw erro(503, 'Falta configurar a chave do narrador (ANTHROPIC_API_KEY).');
  const [m] = await q(`select m.dados from mesas m join membros b on b.mesa_id = m.id where m.id = $1 and b.usuario_id = $2 and m.ocupado_por = $3 and m.ocupado_ate > now()`, [id, u.id, texto(b.aba, 40)]);
  if (!m) throw erro(409, 'A vez passou para outra pessoa.');
  const [p] = await somar(u.id, 1), [t] = await somar('todos', 1), devolver = () => Promise.all([somar(u.id, -1), somar('todos', -1)]);
  if (p.n > (+process.env.LIMITE_POR_PESSOA || 80) || t.n > (+process.env.LIMITE_TOTAL || 300)) { await devolver(); throw erro(429, 'O limite de narrações de hoje acabou. Ele volta à meia-noite (horário UTC).'); }
  const st = m.dados, regras = N.regrasNarrador();
  const tudo = b.caso ? N.pedidoCaso(st, texto(b.texto, 300)) : N.pedidoTurno(st, texto(b.quem, 60), texto(b.texto, 900), texto(b.info, 700));
  const corta = new AbortController(), relogio = setTimeout(() => corta.abort(), 110000); res.on('close', () => corta.abort());
  let r; try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: corta.signal, headers: { 'content-type': 'application/json', 'x-api-key': chave, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.MODELO || 'claude-sonnet-5-6', max_tokens: 8000, stream: true, system: [{ type: 'text', text: regras, cache_control: { type: 'ephemeral' } }], messages: [{ role: 'user', content: tudo.slice(regras.length) }] })
    });
    if (!r.ok) { console.error('Narrador', r.status, (await r.text()).slice(0, 500)); throw erro(502, r.status === 401 ? 'A chave do narrador não é válida.' : r.status === 429 || r.status === 529 ? 'O narrador está sobrecarregado. Tente de novo em um minuto.' : 'O narrador recusou o pedido. Confira os créditos da chave da API.'); }
  } catch (e) { clearTimeout(relogio); await devolver(); if (e.publico) throw e; throw erro(502, 'O narrador não respondeu.'); }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  const le = new TextDecoder(); let resto = '';
  try {
    for await (const parte of r.body) {
      resto += le.decode(parte, { stream: true }); const linhas = resto.split('\n'); resto = linhas.pop();
      for (const l of linhas) if (l.startsWith('data:')) { const e = JSON.parse(l.slice(5)); if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') res.write(e.delta.text); }
    }
  } catch (e) { if (e.name !== 'AbortError') console.error(e); }
  clearTimeout(relogio); res.end();
});
