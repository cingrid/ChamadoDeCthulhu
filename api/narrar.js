// Narrador. A chave da API fica só aqui. O pedido é montado no servidor, com a campanha gravada no banco.
const { q } = require('../lib/banco');
const { rota, exigir, erro } = require('../lib/sessao');
Object.assign(globalThis, require('../public/regras.js'), require('../public/cenas.js'));
const N = require('../public/narrador.js');
const URL_IA = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
// Tenta os modelos em ordem: se a cota gratuita de um acabou, passa para o próximo.
// Criar um caso novo pede mais qualidade e acontece pouco, então começa pelo modelo maior.
const LEVES = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const modelos = caso => process.env.MODELO ? [process.env.MODELO, ...LEVES] : caso ? ['gemini-3.8-flash', ...LEVES] : LEVES;
const texto = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const somar = (quem, n) => q(`insert into uso values ($1, current_date, $2) on conflict (quem, dia) do update set n = greatest(0, uso.n + $2) returning n`, [quem, n]);

module.exports = rota(async (req, res) => {
  if (req.method !== 'POST') throw erro(405, 'Use POST.');
  const u = await exigir(req), b = req.body, id = texto(b.mesa, 40), chave = process.env.GEMINI_API_KEY;
  if (!chave) throw erro(503, 'Falta configurar a chave do narrador (GEMINI_API_KEY).');
  const [m] = await q(`select m.dados from mesas m join membros b on b.mesa_id = m.id where m.id = $1 and b.usuario_id = $2 and m.ocupado_por = $3 and m.ocupado_ate > now()`, [id, u.id, texto(b.aba, 40)]);
  if (!m) throw erro(409, 'A vez passou para outra pessoa.');
  const [p] = await somar(u.id, 1), [t] = await somar('todos', 1), devolver = () => Promise.all([somar(u.id, -1), somar('todos', -1)]);
  if (p.n > (+process.env.LIMITE_POR_PESSOA || 200) || t.n > (+process.env.LIMITE_TOTAL || 450)) { await devolver(); throw erro(429, 'O limite de narrações de hoje acabou. Ele volta à meia-noite (horário UTC).'); }
  const st = m.dados, regras = N.regrasNarrador();
  const tudo = b.caso ? N.pedidoCaso(st, texto(b.texto, 300)) : N.pedidoTurno(st, texto(b.quem, 60), texto(b.texto, 900), texto(b.info, 700));
  const corta = new AbortController(), relogio = setTimeout(() => corta.abort(), 110000); res.on('close', () => corta.abort());
  let r; try {
    for (const model of modelos(!!b.caso)) {
      r = await fetch(URL_IA, {
        method: 'POST', signal: corta.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + chave },
        body: JSON.stringify({ model, stream: true, max_tokens: 8000, reasoning_effort: 'low', messages: [{ role: 'system', content: regras }, { role: 'user', content: tudo.slice(regras.length) }] })
      });
      if (r.ok) break;
      console.error('Narrador', model, r.status, (await r.text()).slice(0, 500));
      if (r.status === 401 || r.status === 403) break;
    }
    if (!r.ok) throw erro(502, r.status === 429 ? 'A cota gratuita do narrador acabou por agora. Espere um minuto; se continuar, ela volta amanhã.' : [400, 401, 403].includes(r.status) ? 'O narrador recusou o pedido. Confira se a GEMINI_API_KEY está certa.' : 'O narrador está sobrecarregado. Tente de novo em um minuto.');
  } catch (e) { clearTimeout(relogio); await devolver(); if (e.publico) throw e; throw erro(502, 'O narrador não respondeu.'); }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  const le = new TextDecoder(); let resto = '';
  try {
    for await (const parte of r.body) {
      resto += le.decode(parte, { stream: true }); const linhas = resto.split('\n'); resto = linhas.pop();
      for (const l of linhas) if (l.startsWith('data:') && !l.includes('[DONE]')) { const t = JSON.parse(l.slice(5)).choices?.[0]?.delta?.content; if (t) res.write(t); }
    }
  } catch (e) { if (e.name !== 'AbortError') console.error(e); }
  clearTimeout(relogio); res.end();
});
