// Liga a tela ao servidor: conta, investigadores, campanhas compartilhadas e narrador.
const Nuvem = (() => {
  async function pedir(rota, corpo) {
    let r; try { r = await fetch('/api/' + rota, corpo ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) } : undefined); } catch (e) { throw { code: 'unavailable', message: 'Sem conexão com a internet.' }; }
    const j = await r.json().catch(() => ({ erro: 'Erro no servidor.' }));
    if (!r.ok) throw { code: { 401: 'sem_login', 404: 'nao_existe', 409: 'conflito', 429: 'rate_limited' }[r.status] || 'servidor', status: r.status, message: j.erro, dados: j.dados };
    return j;
  }
  const aba = Math.random().toString(36).slice(2) + Date.now().toString(36);
  let eu = null, info = {}, avisoPresenca = () => { }, pessoas = {}, emJogo = false, lista = null, ouvinteLista = null;
  const snap = d => ({ id: d?.id, exists: !!d, data: () => d, metadata: { fromCache: false } });
  const conjunto = l => ({ docs: l.map(snap), metadata: { fromCache: false } });
  const visivel = () => document.visibilityState === 'visible';
  // Pergunta ao servidor de tempos em tempos; para quando a página está escondida.
  function repetir(f, ms) { let t, vivo = true; const g = async () => { clearTimeout(t); if (!vivo) return; if (visivel()) await f(); if (vivo) t = setTimeout(g, ms); }, v = () => visivel() && g(); document.addEventListener('visibilitychange', v); g(); return () => { vivo = false; clearTimeout(t); document.removeEventListener('visibilitychange', v); }; }
  async function lerLista() { const l = (await pedir('mesas')).lista; lista = l; ouvinteLista?.(conjunto(l)); return l; }

  const mesa = id => ({
    async set(d) { try { return await pedir('mesas', { acao: 'salvar', id, aba, dados: d }); } catch (e) { throw e; } },
    delete: async () => { await pedir('mesas', { acao: 'apagar', id }); await lerLista(); },
    onSnapshot(f, falhou) {
      let v = -1, erros = 0; emJogo = true;
      const para = repetir(async () => { try { const r = await pedir(`mesas?id=${id}&v=${v}`); erros = 0; r.presentes.forEach(p => pessoas[p.id] = p); avisoPresenca(r.presentes, true); if (r.dados) { v = r.dados._v; f(snap(r.dados)); } } catch (e) { if (e.code === 'nao_existe' && v < 0 && ++erros < 10) return; /* a primeira gravação ainda está a caminho */ if (e.code === 'nao_existe' || e.code === 'sem_login') { if (e.code === 'sem_login') avisoPresenca([], false, 'Sua sessão terminou. Entre de novo.'); para(); falhou?.(e); } else if (++erros > 2) avisoPresenca([], false); } }, 2000);
      return () => { emJogo = false; para(); lerLista().catch(() => { }); };
    }
  });
  const nada = { set: async () => { }, delete: async () => { }, acquire: async () => ({ acquired: true }) };
  const db = {
    doc(c) {
      const p = c.split('/');
      if (p[0] === 'mesas' && p.length === 2) return mesa(p[1]);
      if (p[0] === 'mesas') return { set: d => pedir('mesas', { acao: 'historico', id: p[1], n: d.n, dados: d }), delete: async () => { } };
      if (p[0] === 'travas') return { ...nada, acquire: async ({ v }) => { const r = await pedir('mesas', { acao: 'trancar', id: p[1], aba, v }); return { acquired: r.ok, dados: r.dados }; } };
      return nada;
    },
    collection(c) {
      const p = c.split('/');
      if (p[0] === 'mesas' && p[2] === 'log') { const o = { orderBy: () => o, limit: () => o, get: async () => ({ docs: (await pedir(`mesas?id=${p[1]}&historico=1`)).lista.map(snap) }) }; return o; }
      if (p[0] === 'mesas') return { get: async () => ({ docs: [] }), onSnapshot(f, falhou) { ouvinteLista = f; return repetir(async () => { if (emJogo) return; try { await lerLista(); } catch (e) { if (!lista) falhou?.(e); } }, 15000); } };
      let l = [], ouve = () => { }; const manda = () => ouve(conjunto(l));
      return { doc: id => ({ set: async d => { l = [d, ...l.filter(x => x.id !== id)]; manda(); await pedir('personagens', { acao: 'salvar', dados: d }); }, delete: async () => { l = l.filter(x => x.id !== id); manda(); await pedir('personagens', { acao: 'apagar', id }); } }), onSnapshot(f) { ouve = f; pedir('personagens').then(r => { l = r.lista; manda(); }).catch(() => { }); return () => { }; } };
    }
  };
  const guarda = {}; const dbUnico = { ...db, collection: c => c.startsWith('data/users/') ? guarda[c] ??= db.collection(c) : db.collection(c) };
  const user = { me: async () => eu && { id: eu.id, name: eu.nome }, id: async () => eu?.id || null, can: async () => true, profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: pessoas[i]?.nome || '' }])) };
  async function sample(_, { onText, pedido }) {
    let r; try { r = await fetch('/api/narrar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...pedido, aba }) }); } catch (e) { throw { code: 'rede', message: 'Sem conexão com a internet.' }; }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw { code: r.status === 429 ? 'rate_limited' : 'servidor', message: j.erro || 'O narrador não respondeu.' }; }
    const le = r.body.getReader(), d = new TextDecoder(); let t = ''; for (; ;) { const { done, value } = await le.read(); if (done) break; t += d.decode(value, { stream: true }); onText({ text: t }); } return { text: t };
  }
  const entrada = pedir('conta').then(r => { eu = r.usuario; info = r; }).catch(e => { info = { erro: e.message }; });
  return {
    pedir, aba, get eu() { return eu; }, get info() { return info; }, entrada, presenca: f => { avisoPresenca = f; },
    use: async n => { await entrada; return !eu ? null : n === 'db' ? dbUnico : n === 'user' ? user : n === 'sample' ? sample : null; },
    convite: async codigo => { const r = await pedir('mesas', { acao: 'entrar', codigo }); await lerLista(); return r.id; }, trocarCodigo: id => pedir('mesas', { acao: 'trocarCodigo', id })
  };
})();
