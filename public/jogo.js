// Tela, campanha salva, combate, perseguição e conversa com o narrador.
{
const $ = i => document.getElementById(i);
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const copia = x => JSON.parse(JSON.stringify(x));
const txt = (s, n = 400) => String(s ?? '').slice(0, n);
const lim = (v, a, b, d) => { v = Math.round(+v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
const semAc = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const bt = (a, t, x = '', c = '', dis = '') => `<button data-a="${a}" data-x="${E(x)}" class="${c}" ${dis ? 'disabled' : ''}>${t}</button>`;
let gente = [], presenca = { o: {} }, escr = null, usuario = null, eue = null, nomes = {}, soLer = false, carregou = false, remoto = null, liberados = new Set(), db = null, sample = null, uid = null, st = null, eu = 0, meus = [], mesas = [], desligar = null, pensando = false, pronto = false, sel = { l: 0, p: [] }, cria = null;
const DIAS = 180;

function avisar(t) { const a = $('aviso'); a.textContent = t; a.hidden = false; clearTimeout(avisar.t); avisar.t = setTimeout(() => a.hidden = true, 5000); }
const dlg = h => { $('dlg').innerHTML = '<button class="x" data-a="fechar" aria-label="Fechar">×</button>' + h; if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; };
const fechar = () => $('dlg').open && $('dlg').close();

// ---------- Armazenamento: banco compartilhado ou, sem ele, este navegador ----------
const LS = { get: k => { try { return JSON.parse(localStorage.getItem('vdb:' + k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('vdb:' + k, JSON.stringify(v)); } catch (e) { } }, del: k => { try { localStorage.removeItem('vdb:' + k); } catch (e) { } }, lista: p => { const r = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('vdb:' + p)) r.push(JSON.parse(localStorage.getItem(k))); } } catch (e) { } return r; } };
// Dados gravados por outra pessoa da mesa: descarta o que não tem forma de campanha e força números a serem números.
const NUM = new Set(['pv', 'pvMax', 'pm', 'pmMax', 'san', 'sanDia', 'sorte', 'mov', 'din', 'build', 'qtd', 'mun', 'carga', 'x', 'y', 'hora', 'gap', 'rod', 'upd', 'rev', 'nlog', 'casos', 'idade', 'max', 'des', 'lutar', 'esq', 'arm', 'alvo', 'turno', 'reg', 'ob', 'r', 'p', 'e', 'h', 'c', 'bonus']);
function limpar(o, pai = '') {
  if (Array.isArray(o)) return o.map(v => limpar(v, pai === 'todos' ? 'num' : pai));
  if (o && typeof o === 'object') { const s = {}; for (const k in o) { if (k === '__proto__') continue; s[k] = pai === 'per' || pai === 'a' || pai === 'est' || (NUM.has(k) && typeof o[k] !== 'object') ? Number(o[k]) || 0 : limpar(o[k], k === 'per' || k === 'a' || k === 'est' || k === 'todos' ? k : ''); } return s; }
  return pai === 'num' ? Number(o) || 0 : o;
}
const valida = m => !!m && /^[a-z0-9]{6,40}$/.test(m.id) && !!m.caso && Array.isArray(m.pj) && m.pj.length > 0 && m.pj.every(p => p?.per && p.a && Array.isArray(p.itens)) && !!m.locs?.[m.aqui] && Array.isArray(m.log) && Array.isArray(m.pend);
const meuPJ = p => !p.dono || !uid || p.dono === uid || liberados.has(p.id);
const status = t => { $('salvo').textContent = t; };
const refPJ = id => db.collection('data/users/' + uid).doc(id);
let fila = Promise.resolve(), sujo = false;
function salvar() {
  if (!st || soLer) return; st.upd = Date.now(); st.rev = (st.rev || 0) + 1; st.por = aba; status('Salvando…'); clearTimeout(salvar.t); salvar.t = setTimeout(sincPJ, 1200);
  while (st.log.length > 44) { const bl = st.log.splice(0, 22), n = st.nlog = (st.nlog || 0) + 1, k = String(n).padStart(4, '0'); if (db) { const s = st, g = () => db.doc(`mesas/${s.id}/log/${k}`).set({ n, e: bl }); g().catch(() => new Promise(r => setTimeout(r, 1500)).then(g)).catch(() => { s.log.unshift(...bl); avisar('Uma parte antiga da história ainda não foi arquivada. Ela continua na tela.'); }); } else LS.set(`log:${st.id}:${k}`, { n, e: bl }); }
  if (!db) { LS.set('mesa:' + st.id, st); status('Salvo neste navegador'); return; }
  if (sujo) return; sujo = true; const dono = st;
  fila = fila.then(async () => { sujo = false; const d = copia(st?.id === dono.id ? st : dono), ok = () => status('Salvo ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })); try { versao(d.id, await db.doc('mesas/' + d.id).set(d)); ok(); } catch (e) { if (e.code === 'conflito') return perdeu(e, d.id); if (e.code === 'sem_login') { status('Sessão terminada'); return Acesso.abrir('entrar', 'Sua sessão terminou. Entre de novo para continuar.'); } await new Promise(r => setTimeout(r, 900)); try { versao(d.id, await db.doc('mesas/' + d.id).set(d)); ok(); } catch (e2) { if (e2.code === 'conflito') return perdeu(e2, d.id); status('Não salvo'); avisar(e2.message || 'Não consegui gravar.'); } } });
}
// O servidor numera cada gravação. A campanha guarda em _v o número em que se baseia.
function versao(id, r) { if (st?.id === id) { st._v = Math.max(st._v || 0, r.versao); st._codigo = r.codigo; } }
function perdeu(e, id) { if (st?.id !== id || !e.dados) return; remoto = e.dados; if (!pensando) { receber(); avisar('Outra pessoa agiu no mesmo instante. A sua última ação não foi contada.'); } }
function guardarPJ(p) { if (soLer || (p.dono || null) !== (uid || null)) return; const c = copia(p); guardarPJ.u[p.id] = JSON.stringify(c); const i = meus.findIndex(x => x.id === c.id); if (i < 0) meus.push(c); else meus[i] = c; if (db && uid) refPJ(c.id).set(c).catch(() => avisar('Não consegui gravar o investigador.')); else LS.set('pj:' + c.id, c); }
guardarPJ.u = {};
const guardarTodos = () => st.pj.forEach(guardarPJ);
// A cada mudança, cada jogador grava no próprio login os investigadores que são dele.
function sincPJ() { if (st) st.pj.forEach(p => { if (JSON.stringify(p) !== guardarPJ.u[p.id]) guardarPJ(p); }); }

async function iniciar() {
  $('capaArte').innerHTML = cena('farol', 'capa7', 23, 'nevoa'); casa();
  const usar = n => Nuvem.use(n).catch(() => null);
  usar('sample').then(s => { sample = s; if (st) mao(); });
  const [d, u] = await Promise.all([usar('db'), usar('user')]);
  usuario = u; if (u) { eue = await u.me().catch(() => null); uid = eue?.id || null; soLer = (await u.can?.('data.write').catch(() => null)) === false; } db = d; pronto = true; conta();
  if (!db) { mesas = LS.lista('mesa:').filter(valida).map(m => limpar(m)); meus = LS.lista('pj:'); carregou = true; conta(); casa(); voltar(); rota(); return; }
  if (!uid) meus = LS.lista('pj:');
  let ouviu = false; setTimeout(() => { if (!ouviu) $('mesas').innerHTML = '<p>As campanhas salvas ainda não responderam. Confira a internet; a lista aparece aqui sozinha.</p>'; }, 10000);
  db.collection('mesas').onSnapshot(s => {
    ouviu = true; mesas = s.docs.map(x => x.data()).filter(valida).map(m => limpar(m));
    if (!s.metadata.fromCache) for (const m of mesas) if (m.dono === uid && uid && Date.now() - m.upd > DIAS * 864e5 && m.id !== st?.id) apagarMesa(m);
    const nova = !carregou && !s.metadata.fromCache; if (nova) carregou = true; if (!st) casa(); conta(); voltar(); if (nova) rota();
  }, () => { ouviu = true; $('mesas').innerHTML = '<p>Não consegui ler as campanhas salvas. Reabra a página.</p>'; });
  if (uid) db.collection('data/users/' + uid).onSnapshot(s => { meus = s.docs.map(x => x.data()).filter(x => x.per && x.a && Array.isArray(x.itens)).map(p => limpar(p)); conta(); if (!st) casa(); }, () => { });
}
let volta = null; function voltar() { if (volta && !st) { const m = mesas.find(x => x.id === volta.mesa); if (m) { const v = volta; volta = null; abrir(m); eu = v.eu || 0; $('texto').value = v.t || ''; tela(); } } }
async function apagarMesa(m) { if (!db) { LS.del('mesa:' + m.id); mesas = LS.lista('mesa:'); casa(); return; } try { const s = await db.collection(`mesas/${m.id}/log`).get(); for (const d of s.docs) await db.doc(`mesas/${m.id}/log/${d.id}`).delete(); await db.doc('travas/' + m.id).delete().catch(() => { }); await db.doc('mesas/' + m.id).delete(); } catch (e) { avisar(e.message || 'Não consegui apagar.'); } }

// ---------- Endereços: #inicio, #personagens, #conta e #mesa-<código> ----------
const estreita = matchMedia('(max-width:680px),(max-height:520px)');
const irPara = h => { if (location.hash.slice(1) !== h) location.hash = h; };
function rota() {
  const h = location.hash.slice(1);
  if (h.startsWith('convite-')) { if (!uid) return Acesso.abrir('cadastrar', 'Você recebeu um convite. Crie o cadastro ou entre para jogar.'); if (st) deixar(); return aceitarConvite(h.slice(8)); }
  if (h.startsWith('mesa-') && !uid) return Acesso.abrir('entrar', 'Entre para abrir a campanha.');
  if (h.startsWith('mesa-')) {
    const id = h.slice(5); if (st?.id === id || !carregou) return;
    if (pensando) { irPara('mesa-' + st.id); return avisar('Espere o narrador terminar esta resposta.'); }
    const m = mesas.find(x => x.id === id); if (m) { if (st) deixar(); fechar(); entrar(m); } else { if (st) deixar(); irPara('inicio'); avisar('Esta campanha não existe mais, ou você não tem acesso a ela.'); } return;
  }
  if (st) { if (pensando) { irPara('mesa-' + st.id); return avisar('Espere o narrador terminar esta resposta.'); } fechar(); deixar(); }
  if (h === 'personagens') $('secPJ').scrollIntoView(); if (h === 'conta') F.conta();
}
async function aceitarConvite(c) { try { const id = await Nuvem.convite(c); irPara('mesa-' + id); rota(); } catch (e) { irPara('inicio'); avisar(e.message || 'O convite não funcionou.'); } }
function deixar() { guardarTodos(); salvar(); clearTimeout(salvar.t); desligar?.(); desligar = null; st = remoto = null; tela.k = null; if (!db) mesas = LS.lista('mesa:').filter(valida).map(m => limpar(m)); $('jogo').hidden = true; $('mesaGente').hidden = true; $('casa').hidden = false; casa(); conta(); }
function entrar(m) {
  abrir(m); const m1 = st.pj.findIndex(p => (p.dono || null) === uid && !p.morto); if (m1 >= 0) { eu = m1; tela(); return; }
  if (uid && !soLer && st.pj.some(p => p.dono)) dlg(`<h2>Entrar nesta campanha</h2><p>Os investigadores que já estão aqui são de outra pessoa. Traga um seu, ou jogue por um deles nesta tela.</p><p>${bt('entrarPJ', 'Entrar com um investigador meu', '', 'pri')}</p><div class="roda">${st.pj.filter(p => !p.morto).map(p => cartaoPJ(p, 'porOutro', p.id)).join('')}</div>`);
}

// ---------- Conta (login) ----------
function conta() {
  if (!pronto) return; const n = eue?.name || '';
  $('conta').innerHTML = uid && db ? `<div><b>Você entrou como ${E(n)}</b>${meus.length} ${meus.length === 1 ? 'investigador guardado' : 'investigadores guardados'} na sua conta.</div>${bt('conta', 'Minha conta')}`
    : `<div><b>Crie seu cadastro para jogar</b>Os investigadores e as campanhas ficam guardados na sua conta e abrem em qualquer aparelho.</div>${bt('acesso', 'Criar cadastro', 'cadastrar')}${bt('acesso', 'Entrar', 'entrar')}`;
}

// ---------- Página inicial ----------
const cartaoPJ = (p, a, x, on) => `<button class="pj" data-a="${a}" data-x="${E(x)}" ${on === undefined ? '' : `aria-pressed="${on}"`}>${retrato(p.rosto)}<span><b>${E(p.nome)}</b><small>${E(p.ocup)}, ${E(p.idade)} anos${p.casos ? ' · ' + E(p.casos) + ' casos' : ''}${p.morto ? ' · fora do jogo' : ''}</small><small>${E(txt(p.hist, 150))}</small></span></button>`;
function casa() {
  if (st) return;
  if (pronto) $('mesas').innerHTML = mesas.sort((a, b) => b.upd - a.upd).map(m => { const L = m.locs?.[m.aqui] || { tipo: 'rua', nome: '' }; return `<div class="mesa"><div class="arte">${cena(L.tipo, L.id, m.hora, m.clima)}</div><div><h3>${E(m.caso.titulo)}</h3><span class="fr">${E(m.pj.map(p => p.nome).join(', '))}<br>Caso ${E(m.caso.n)}, em ${E(L.nome)}<br><span class="mini">Jogada em ${new Date(m.upd).toLocaleDateString('pt-BR')}. Apaga em ${new Date(m.upd + DIAS * 864e5).toLocaleDateString('pt-BR')} se ninguém jogar.</span></span><div class="linha">${bt('abrirMesa', 'Continuar', m.id, 'pri')}${bt('pedirApagar', m.dono === uid ? 'Apagar' : 'Sair da campanha', m.id)}</div></div></div>`; }).join('') || '<p class="fr">Nenhuma campanha ainda. A primeira começa no botão “Começar uma campanha”.</p>';
  
  $('roster').innerHTML = meus.map(p => cartaoPJ(p, 'verPJ', p.id)).join('') || '<p class="fr">Os investigadores que você criar ou jogar ficam guardados aqui, com tudo que aprenderam.</p>';
}
const opcoesPJ = () => [...meus.filter(p => !p.morto), ...PRONTOS.filter(x => !meus.some(m => m.nome === x.nome))];
function telaNova() {
  const l = opcoesPJ();
  dlg(`<h2>Nova campanha</h2><p>Onde começa</p><div class="roda">${COMECOS.map((c, i) => `<button class="lug" data-a="selLugar" data-x="${i}" aria-pressed="${sel.l === i}"><div class="arte">${cena(c.tipo, 'n' + i, c.hora + 2, c.clima)}</div><span><b>${E(c.lugar)}</b>${E(c.resumo)}</span></button>`).join('')}</div>
  <p>Quem investiga (de 1 a 4)</p><div class="roda">${l.map((p, i) => cartaoPJ(p, 'selPJ', i, sel.p.includes(p.nome))).join('')}</div><p class="linha">${bt('comecar', 'Começar com ' + (sel.p.length || 'ninguém'), '', 'pri', !sel.p.length)}${bt('criarPJ', 'Criar outro investigador')}${bt('fechar', 'Voltar')}</p>`);
  $('dlg').style.width = 'min(980px,calc(100vw - 24px))';
}

// ---------- Criação de investigador ----------
function novaCria() { const [a, n] = ajustarIdade(rolarAtributos(), 28); cria = { nome: '', ocup: 'Jornalista', idade: 28, bruto: null, a, notas: n, modo: 'rolar', per: {}, hist: '', rosto: { h: 0, c: 0 }, arma: '' }; }
function contas() {
  const o = OCU[cria.ocup], tO = pontosOcup(cria.ocup, cria.a), tI = cria.a.INT * 2; let gO = 0, gI = 0;
  for (const [k, v] of Object.entries(cria.per)) { if (o.p.includes(k) || k === 'Nível de crédito') gO += v; else gI += v; }
  const sobra = Math.max(0, gO - tO); return { rO: Math.max(0, tO - gO), rI: tI - gI - sobra, tO, tI };
}
function telaCria() {
  const o = OCU[cria.ocup], c = contas(), soma = Object.values(cria.a).reduce((x, y) => x + y, 0);
  const lin = k => `<label class="${o.p.includes(k) ? 'oc' : ''}"><span>${E(k)} <small class="fr">${base(k, cria.a)} + pontos = <b data-t="${E(k)}">${base(k, cria.a) + (cria.per[k] || 0)}</b></small></span><input type="number" min="0" max="${90 - base(k, cria.a)}" inputmode="numeric" data-per="${E(k)}" aria-label="Pontos em ${E(k)}" value="${cria.per[k] || 0}"></label>`;
  dlg(`<h2>Criar investigador</h2><div class="linha"><div style="width:96px">${retrato(cria.rosto)}</div>${bt('rosto', 'Trocar cabelo', 'h')}${bt('rosto', 'Trocar roupa', 'c')}</div>
  <p><label>Nome<input id="cNome" value="${E(cria.nome)}" maxlength="40"></label></p><div class="linha"><label style="flex:2">Ocupação<select id="cOcup">${Object.keys(OCU).map(k => `<option ${k === cria.ocup ? 'selected' : ''}>${k}</option>`).join('')}</select></label><label style="flex:1">Idade<input id="cIdade" type="number" min="15" max="89" value="${cria.idade}"></label></div>
  <h3 style="margin:18px 0 8px">Atributos</h3><div class="linha">${bt('rolarAtr', 'Rolar os dados')}${bt('comprarAtr', 'Distribuir 460 pontos')}</div><p class="fr mini">${cria.modo === 'rolar' ? 'Rolados, com ajuste de idade: ' + E(cria.notas.join('; ') || 'nenhum') + '.' : `Usados ${soma} de 460. Cada atributo vai de 15 a 90.`}</p>
  <div class="atr">${Object.keys(ATR).map(k => `<label>${ATR[k]}<input type="number" min="15" max="99" data-atr="${k}" value="${cria.a[k]}" ${cria.modo === 'rolar' ? 'readonly' : ''}></label>`).join('')}</div>
  <h3 style="margin:18px 0 8px">Perícias</h3><p id="cPts" class="fr"></p><p class="linha">${bt('autoPer', 'Distribuir por mim')}${bt('zeraPer', 'Zerar')}</p><p class="fr mini">As perícias claras são da ocupação. Nível de crédito de ${o.c[0]} a ${o.c[1]}: define o dinheiro inicial. Mitos só cresce durante o jogo.</p>
  <div class="pts">${[...o.p, 'Nível de crédito', ...Object.keys(PER).filter(k => !o.p.includes(k) && k !== 'Mitos' && k !== 'Nível de crédito')].map(lin).join('')}</div>
  <p><label>Arma inicial<select id="cArma"><option value="">Nenhuma</option>${Object.keys(ARMAS).slice(1).map(k => `<option ${k === cria.arma ? 'selected' : ''}>${k}</option>`).join('')}</select></label></p><p><label>História em uma ou duas frases<textarea id="cHist" rows="3" maxlength="400">${E(cria.hist)}</textarea></label></p>
  <p class="linha">${bt('salvarCria', 'Guardar investigador', '', 'pri')}${bt('fechar', 'Cancelar')}</p>`);
  mostraPts();
}
function mostraPts() { const c = contas(); $('cPts').textContent = `Restam ${c.rO} de ${c.tO} pontos da ocupação e ${c.rI} de ${c.tI} pontos livres.`; $('cPts').style.color = c.rI < 0 ? 'var(--sang)' : ''; }
function distribuir() {
  const o = OCU[cria.ocup]; cria.per = { 'Nível de crédito': Math.round((o.c[0] + o.c[1]) / 2) };
  const tenta = (k, n) => { const t = (cria.per[k] || 0) + n; if (base(k, cria.a) + t <= 75) cria.per[k] = t; };
  let g = 0; while (contas().rO >= 5 && g++ < 600) tenta(o.p[g % 8], 5);
  const L = ['Encontrar', 'Escutar', 'Esquiva', 'Lutar', 'Primeiros socorros', 'Furtividade', 'Pesquisa', 'Persuasão'].filter(k => !o.p.includes(k)); g = 0; while (contas().rI >= 5 && g++ < 600) tenta(L[g % L.length], 5);
}

// ---------- Campanha ----------
const LOC = (nome, tipo, x) => ({ id: novoId(), nome: txt(nome, 60), tipo: TIPOS[tipo] ? tipo : 'rua', vis: false, nota: '', objs: [], liga: [], ...x });
const achaLoc = n => { const s = semAc(n); return Object.values(st.locs).find(l => l.reg === st.reg && semAc(l.nome) === s) || Object.values(st.locs).find(l => l.reg === st.reg && s.length > 4 && (semAc(l.nome).includes(s) || s.includes(semAc(l.nome)))); };
function porLocal(L, de) {
  const ocup = new Set(Object.values(st.locs).map(l => l.x + ',' + l.y)), o = de || { x: Math.max(-3, ...Object.values(st.locs).map(l => l.x)) + 3, y: 0 };
  let ok = null; for (let r = de ? 1 : 0; !ok && r < 40; r++) { const c = []; for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && !ocup.has(o.x + dx + ',' + (o.y + dy))) c.push([o.x + dx, o.y + dy]); if (c.length) ok = c[D(c.length) - 1]; }
  [L.x, L.y] = ok; L.reg = st.reg; if (de) { L.liga.push(de.id); de.liga.push(L.id); } st.locs[L.id] = L; return L;
}
const normObj = o => ({ nome: txt(o.nome, 60), tipo: ['pessoa', 'item'].includes(o.tipo) ? o.tipo : 'coisa', desc: txt(o.desc, 200) });
function normAcao(a) { const per = achaPer(a.pericia); return { texto: txt(a.texto, 120), per, dif: EXIGE[a.dificuldade] ? a.dificuldade : 'regular', bonus: lim(a.bonus, -2, 2, 0), risco: txt(a.risco, 160) }; }
function achaPer(s) { if (!s) return null; const q = semAc(s); return [...Object.keys(PER), ...Object.keys(ATR), 'Sorte'].find(k => semAc(k) === q) || Object.keys(ATR).find(k => semAc(ATR[k]) === q) || Object.keys(PER).find(k => q.length > 3 && semAc(k).startsWith(q.slice(0, 6))) || null; }

function criarMesa(c, pj) {
  st = { id: novoId(), dono: uid, criado: Date.now(), upd: Date.now(), rev: 0, lugar: c.lugar, pj, locs: {}, reg: 1, regs: { 1: c.lugar }, aqui: null, hora: c.hora, clima: c.clima, turno: 0, caso: { n: 1, titulo: c.titulo, verdade: c.verdade, pistas: c.pistas }, feitos: [], pistas: [], memoria: [], avisos: [], log: [], nlog: 0, acoes: c.acoes.map(a => normAcao({ texto: a[0], pericia: a[1], dificuldade: a[2], risco: a[3] })), pend: [], comb: null, fuga: null, fase: 'jogo', ocupado: null, falha: null, evol: null };
  const ini = porLocal(LOC(c.aqui, c.locais.find(l => l[0] === c.aqui)[1], { ...c.locais.find(l => l[0] === c.aqui)[2] }));
  c.locais.filter(l => l[0] !== c.aqui).forEach(l => porLocal(LOC(l[0], l[1], l[2]), ini));
  st.aqui = ini.id; ini.vis = true; ini.objs = c.objetos.map(o => normObj({ nome: o[0], tipo: o[1], desc: o[2] }));
  diz('c', c.titulo); diz('n', c.narracao); guardarTodos(); salvar(); ouvir(st.id); eu = 0; irPara('mesa-' + st.id); tela();
}
function ouvir(id) { if (!db) return; desligar?.(); desligar = db.doc('mesas/' + id).onSnapshot(s => { if (!s.exists || !st || st.id !== id) return; const d = s.data(); if (!valida(d)) return; remoto = d; if (!pensando && ((d.rev || 0) > (st.rev || 0) || (d.rev === st.rev && d.por !== aba && d.upd > st.upd))) receber(); }, e => { if (e.code === 'nao_existe' && st?.id === id) { fechar(); deixar(); irPara('inicio'); avisar('Esta campanha foi apagada por quem a criou.'); } }); }
function receber() { st = limpar(copia(remoto)); if (!$('cNome')) fechar(); if (!meuPJ(J())) { const i = st.pj.findIndex(p => meuPJ(p) && vivo(p)); if (i >= 0) eu = i; } status('Atualizado'); clearTimeout(salvar.t); salvar.t = setTimeout(sincPJ, 1200); tela(); }
function abrir(m) { st = limpar(copia(m)); eu = Math.max(0, st.pj.findIndex(p => !p.morto)); ouvir(st.id); irPara('mesa-' + st.id); status(db ? 'Salvo' : 'Salvo neste navegador'); tela(); }
// Impede que duas telas ajam ao mesmo tempo na mesma campanha.
async function trancar(id) { await fila; try { const r = await db.doc('travas/' + id).acquire({ v: st?._v || 0 }); if (!r.acquired) remoto = r.dados; return r.acquired; } catch (e) { return e.message || 'Sem conexão.'; } }
const diz = (k, t, q) => st.log.push(q ? { k, t: txt(t, 6000), q } : { k, t: txt(t, 6000) });
const regra = t => { diz('r', t); st.avisos.push(t); if (st.avisos.length > 24) st.avisos.shift(); };
const vivo = p => p && !p.morto && !p.incons && !p.morrendo;
const J = () => st.pj[eu] || st.pj[0];
const travado = () => soLer || pensando || (st.ocupado && st.ocupado.ate > Date.now() && st.ocupado.por !== aba);
const aba = Nuvem.aba;

// ---------- Narrador ----------
async function narrar(quem, texto, info, caso) {
  if (!sample) { st.falha = { quem, texto, info, caso }; salvar(); mao(); return; }
  const s = st; pensando = true; st.falha = null; tela();
  const tr = await trancar(s.id); if (st !== s) { pensando = false; return; }
  if (typeof tr === 'string') { pensando = false; st.falha = { quem, texto, info, caso, er: 'rede', msg: tr }; tela(); return; }
  if (!tr) { pensando = false; if (remoto) receber(); return avisar('Outra pessoa agiu no mesmo instante. A sua ação não foi contada; tente de novo.'); }
   st.ocupado = { por: aba, ate: Date.now() + 150000 }; salvar();
  const d = escr = document.createElement('div'); d.className = 'n'; d.textContent = 'O narrador escreve…'; tela();
  let r = null, er = null;
  await fila;
  for (let i = 0; i < 2 && !r; i++) try {
    const o = await sample(null, { pedido: { mesa: s.id, quem, texto, info, caso: !!caso }, onText: ({ text }) => { const p = parcial(text); if (p) d.textContent = p; } });
    r = lerJSON(o.text); if (!r.narracao || (caso && !r.caso?.verdade)) { r = null; throw new Error('vazio'); }
  } catch (e) { er = e; if (e.code && e.code !== 'unavailable') break; }
  pensando = false; if (st !== s) return; st.ocupado = null;
  if (!r) { st.falha = { quem, texto, info, caso, er: er?.code || 'formato', msg: txt(er?.code && er.message, 200) }; salvar(); tela(); return; }
  st.avisos = []; for (const p of st.pj) if (p.louco && !p.morto && !st.comb) p.louco = null;
  if (caso) abreCaso(r); aplicar(r, quem, texto); $('sr').textContent = txt(r.narracao, 3000); st.turno++; salvar(); tela(); seguir();
}
function abreCaso(r) {
  const c = r.caso; st.reg++; st.caso = { n: st.caso.n + 1, titulo: txt(c.titulo, 90) || 'Sem nome', verdade: txt(c.verdade, 2500), pistas: (Array.isArray(c.pistas) ? c.pistas : []).slice(0, 8).map(x => txt(x, 250)) };
  st.lugar = txt(c.lugar, 90); st.regs = { ...st.regs, [st.reg]: st.lugar }; st.turno = 0; st.fase = 'jogo'; st.evol = null; st.hora = (Math.floor(st.hora / 24) + 3) * 24 + lim(c.hora, 0, 23, 18);
  const vv = st.locs[st.aqui], ls = (Array.isArray(r.locais) ? r.locais : []).slice(0, 6), pri = ls.find(l => semAc(l.nome) === semAc(r.mover)) || ls[0] || { nome: 'Chegada', tipo: 'estacao' };
  const L = porLocal(LOC(pri.nome, pri.tipo, { seguro: !!pri.seguro, loja: !!pri.loja })); L.liga.push(vv.id); vv.liga.push(L.id);
  ls.filter(l => l !== pri).forEach(l => porLocal(LOC(l.nome, l.tipo, { seguro: !!l.seguro, loja: !!l.loja }), L)); r.locais = []; r.mover = null; st.aqui = L.id; L.vis = true;
  st.pj.forEach(p => { p.sanDia = p.san; }); diz('c', st.caso.titulo);
}
const quais = n => { const v = st.pj.filter(p => !p.morto); if (!n || semAc(n) === 'todos') return v; const p = v.find(x => semAc(x.nome) === semAc(n)) || v.find(x => semAc(x.nome).includes(semAc(n).split(' ')[0])); return p ? [p] : v.slice(0, 1); };
function darItem(p, nome, qtd, tipo, desc) { nome = txt(nome, 50); const a = ARMAS[nome] ? null : p.itens.find(i => semAc(i.nome) === semAc(nome)); if (a) { a.qtd += qtd; return; } if (p.itens.length >= 24) return regra(`${p.nome} não consegue carregar mais nada.`); const i = montarItem(nome, qtd, tipo); if (!i.desc) i.desc = txt(desc, 200); p.itens.push(i); }
function gastar(p, i, q = 1) { i.qtd -= q; if (i.qtd <= 0) p.itens.splice(p.itens.indexOf(i), 1); }
const normIni = e => { const pv = lim(e.pv, 1, 120, 10); return { nome: txt(e.nome, 50) || 'Agressor', pv, max: pv, des: lim(e.des, 5, 150, 50), lutar: lim(e.lutar, 5, 99, 40), esq: lim(e.esquiva, 0, 99, 25), dano: /^[\dDd+\- ]{1,14}$/.test(e.dano || '') ? e.dano : '1D4', arm: lim(e.armadura, 0, 12, 0), mov: lim(e.mov, 1, 16, 8), tiro: !!e.tiro }; };
function aplicar(r) {
  diz('n', r.narracao); const A = x => Array.isArray(x) ? x : [];
  let L = st.locs[st.aqui]; if (r.nota_local) L.nota = txt(r.nota_local, 220);
  for (const n of A(r.locais).slice(0, 4)) if (n?.nome && !achaLoc(n.nome)) porLocal(LOC(n.nome, n.tipo, { seguro: !!n.seguro, loja: !!n.loja }), L);
  if (r.mover) { const d = achaLoc(r.mover); if (d && d.id !== st.aqui) { st.aqui = d.id; d.vis = true; if (!d.liga.includes(L.id)) { d.liga.push(L.id); L.liga.push(d.id); } L = d; } }
  if (Array.isArray(r.objetos)) L.objs = r.objetos.slice(0, 8).filter(o => o?.nome).map(normObj);
  if (['limpo', 'nevoa', 'chuva', 'tempestade', 'neve'].includes(r.clima)) st.clima = r.clima;
  st.hora += lim(r.minutos, 0, 1440, 10) / 60;
  if (r.memoria) { st.memoria.push(txt(r.memoria, 260)); if (st.memoria.length > 90) st.memoria.splice(6, 20); }
  const ac = A(r.acoes).filter(a => a?.texto).slice(0, 6).map(normAcao); if (ac.length) st.acoes = ac;
  for (const e of A(r.efeitos).slice(0, 10)) {
    const ps = quais(e.quem);
    if (e.t === 'sanidade') ps.forEach(p => st.pend.push({ k: 'san', p: st.pj.indexOf(p), s: txt(e.sucesso || '0', 12), f: txt(e.falha || '1D4', 12), m: txt(e.motivo, 160) }));
    else if (e.t === 'dano') ps.forEach(p => ferir(p, rolar(e.valor)).forEach(regra));
    else if (e.t === 'item' && ps[0] && e.nome) { darItem(ps[0], e.nome, lim(e.qtd, 1, 12, 1), ['consumivel', 'tomo', 'objeto'].includes(e.tipo) ? e.tipo : 'objeto', e.desc); diz('r', `${ps[0].nome} agora carrega: ${txt(e.nome, 50)}.`); }
    else if (e.t === 'perde' && ps[0]) { const i = ps[0].itens.find(i => semAc(i.nome) === semAc(e.nome)); if (i) { gastar(ps[0], i, lim(e.qtd, 1, 99, 1)); diz('r', `${ps[0].nome} fica sem: ${i.nome}.`); } }
    else if (e.t === 'dinheiro' && ps[0]) { const v = lim(e.valor, -500, 500, 0); ps[0].din = Math.max(0, ps[0].din + v); diz('r', `${ps[0].nome}: ${v >= 0 ? '+' : '−'}$${Math.abs(v)}.`); }
    else if (e.t === 'pista' && e.texto) { st.pistas.push({ c: st.caso.n, t: txt(e.texto, 300) }); diz('p', 'Pista anotada: ' + txt(e.texto, 300)); }
    else if (e.t === 'mitos') ps.forEach(p => { const v = lim(e.valor, 1, 10, 1); p.per['Mitos'] = Math.min(99, p.per['Mitos'] + v); p.san = Math.min(p.san, sanMax(p)); diz('r', `${p.nome} aprende o que não devia: Mitos +${v}. Sanidade máxima ${sanMax(p)}.`); });
    else if (e.t === 'feitico' && ps[0] && e.nome) { ps[0].feiticos.push({ nome: txt(e.nome, 50), pm: lim(e.pm, 1, 20, 4), san: txt(e.san || '1D4', 10), efeito: txt(e.efeito, 220) }); diz('r', `${ps[0].nome} aprende: ${txt(e.nome, 50)}.`); }
    else if (e.t === 'combate' && !st.comb) iniciaCombate(A(e.inimigos).slice(0, 6).map(normIni));
    else if (e.t === 'perseguicao' && !st.comb) iniciaFuga(normIni(e.inimigo || {}));
    else if (e.t === 'caso_resolvido') { st.fase = 'entre'; st.comb = st.fuga = null; st.feitos.push({ titulo: st.caso.titulo, final: txt(e.final, 220) }); st.memoria.push(`Caso ${st.caso.n} encerrado: ${txt(e.final, 220)}`); }
  }
  if (r.teste && !st.comb && !st.fuga && st.fase === 'jogo') { const p = quais(r.teste.quem || J().nome)[0], a = normAcao({ ...r.teste, texto: ultima() }); if (p && a.per) pedirTeste(st.pj.indexOf(p), a.per, a.dif, a.bonus, a.texto, a.risco, 'acao'); }
  if (!vivo(J())) { const i = st.pj.findIndex(vivo); if (i >= 0) eu = i; }
}
const ultima = () => { const a = [...st.log].reverse().find(e => e.k === 'a'); return a ? a.t : 'Agir'; };

// ---------- Testes ----------
const pedirTeste = (p, per, dif, bonus, texto, risco, ctx, dados) => st.pend.push({ k: 'teste', p, per, dif, bonus: Math.max(-2, Math.min(2, bonus || 0)), texto, risco, ctx, dados, res: null });
function agir(i, a) { // ação de investigador fora de combate
  const p = st.pj[i]; if (travado() || st.pend.length || !p) return;
  if (!vivo(p)) return avisar(p.nome + ' não pode agir agora.');
  if (!meuPJ(p)) return avisar(p.nome + ' é de outra pessoa. Escolha o seu retrato na ficha.');
  diz('a', a.texto, p.nome); fechar(); $('jogo').dataset.aba = 'cena';
  if (a.per) { pedirTeste(i, a.per, a.dif || 'regular', a.bonus || 0, a.texto, a.risco, 'acao'); salvar(); tela(); }
  else { tela(); narrar(p.nome, a.texto); }
}
const descr = t => `${t.per} ${val(st.pj[t.p], t.per)}, rolou ${t.res.r}: ${NIV[t.res.n]}${t.res.ok ? '' : ' (não alcançou a dificuldade ' + NOMEDIF[t.dif] + ')'}${t.forcado ? ', rolagem forçada' : ''}${t.sorte ? ', com ' + t.sorte + ' de Sorte gasta' : ''}`;
const RES = {
  acao: t => { const p = st.pj[t.p]; narrar(p.nome, t.texto, descr(t) + (!t.res.ok && (t.forcado || t.res.n === 0) ? `. Consequência grave obrigatória: ${t.risco || 'algo pior do que uma falha comum'}` : !t.res.ok && t.risco ? '. Risco anunciado: ' + t.risco : '')); return true; },
  atk: t => { atacar(t); proximo(); },
  def: t => { defender(t); proximo(); },
  manobra: t => { const e = st.comb.inim[t.dados.e]; if (t.res.ok && t.res.n >= nivel(D(100), e.lutar)) { e.preso = 1; regra(`${st.pj[t.p].nome} derruba ${e.nome}, que perde a próxima ação e fica vulnerável.`); } else regra(`${e.nome} resiste à manobra.`); proximo(); },
  fugir: t => { if (t.res.ok) { const e = st.comb.inim.filter(e => e.pv > 0).sort((a, b) => b.mov - a.mov)[0]; st.comb = null; regra('O grupo rompe o combate e foge.'); iniciaFuga(e); } else { regra('Não há passagem. A fuga falha.'); proximo(); } },
  corrida: t => corrida(t),
  esconder: t => { if (t.res.ok) { regra(`O grupo despista ${st.fuga.e.nome}.`); st.fuga = null; st.depois = 'O grupo se escondeu e despistou o perseguidor.'; } else { st.fuga.gap -= 2; regra('O esconderijo não serve. O perseguidor ganha terreno.'); fimFuga(); } },
  morte: t => { const p = st.pj[t.p]; if (!t.res.ok) { p.morto = true; regra(`${p.nome} morreu.`); } else regra(`${p.nome} resiste por mais uma rodada.`); if (st.comb) return; if (!p.morto) { p.resiste = (p.resiste || 0) + 1; if (p.resiste >= 3) { p.morrendo = false; p.resiste = 0; p.pv = 1; p.incons = false; regra(`${p.nome} sobrevive por pura teimosia do corpo.`); } } if (p.morto) { guardarPJ(p); st.depois = `${p.nome} morreu. Narre a morte.`; } },
  socorro: t => { const p = st.pj[t.dados.a]; p.socorro = false; if (t.res.ok) { if (p.morrendo) { p.morrendo = false; p.resiste = 0; p.pv = Math.max(1, p.pv); regra(`${p.nome} está estável, com 1 PV.`); } else regra(`${p.nome} recupera ${curar(p, 1)} PV.`); p.incons = false; } else regra('O curativo não segura. A atadura foi gasta.'); st.hora += .2; if (st.comb) proximo(); },
  medicina: t => { const p = st.pj[t.dados.a]; p.medico = false; if (t.res.ok) { p.morrendo = false; regra(`${p.nome} recupera ${curar(p, rolar('1D3'))} PV depois de uma hora de cuidados.`); p.incons = false; } else regra('O tratamento não faz efeito. O estojo foi gasto.'); st.hora += 1; },
  tomo: t => { const p = st.pj[t.p]; st.hora += 8; const v = t.res.ok ? rolar('1D6') : 1; p.per['Mitos'] = Math.min(99, p.per['Mitos'] + v); p.san = Math.min(p.san, sanMax(p)); regra(`${p.nome} estuda “${t.dados.n}” por oito horas. Mitos +${v}.`); st.pend.push({ k: 'san', p: t.p, s: '1', f: '1D6', m: 'O que o livro ensina não cabe na cabeça.' }); st.depois = `${p.nome} terminou de estudar o tomo “${t.dados.n}” (${t.res.ok ? 'compreendeu; pode aprender um feitiço ou uma pista' : 'compreendeu mal'}). Oito horas passaram.`; }
};
const CTXLUTA = ['atk', 'def', 'manobra', 'fugir', 'morte', 'corrida', 'esconder', 'socorro', 'medicina', 'tomo'];
function seguir() {
  if (!st || st.pend.length || pensando) return;
  if (st.comb) return tique();
  if (st.fuga && fimFuga()) { }
  const m = st.pj.findIndex(p => p.morrendo && !p.morto); if (m >= 0 && !st.pj.some(vivo)) { pedirTeste(m, 'CON', 'regular', 0, 'Resistir à morte', 'Se falhar, morre.', 'morte'); salvar(); tela(); return; }
  if (st.depois) { const t = st.depois; st.depois = null; narrar('', t); return; }
  salvar(); tela();
}

// ---------- Combate ----------
function iniciaCombate(inim) {
  if (!inim.length) return; const o = [];
  st.pj.forEach((p, i) => { if (!p.morto) o.push({ t: 'p', i, d: p.a.DES + (p.itens.some(x => ARMAS[x.nome]?.fogo && x.mun > 0) ? 50 : 0) }); });
  inim.forEach((e, i) => o.push({ t: 'i', i, d: e.des + (e.tiro ? 50 : 0) })); o.sort((a, b) => b.d - a.d);
  st.comb = { inim, o, v: 0, rod: 1, def: {}, alvo: 0, novo: true }; regra('Combate: ' + inim.map(e => e.nome).join(', ') + '.');
}
const comb1 = () => st.comb && st.comb.inim.some(e => e.pv > 0);
function proximo() { if (st.comb) { st.comb.v++; } }
function tique() {
  const c = st.comb;
  for (let g = 0; g < 60; g++) {
    if (!comb1()) { st.comb = null; regra('O combate terminou.'); st.pj.forEach(p => p.louco && (p.louco = null)); salvar(); tela(); narrar('', 'O combate terminou com a derrota dos adversários. Narre o desfecho e o que sobra na cena.'); return; }
    if (!st.pj.some(vivo)) { st.comb = null; regra('Ninguém do grupo está de pé.'); st.pj.forEach(p => { if (!p.morto && p.incons && !p.morrendo) { p.incons = false; p.pv = Math.max(1, p.pv); } }); st.depois = 'Todos caíram em combate. Quem não morreu acorda mais tarde, noutro lugar ou situação, com perda real (itens, tempo, liberdade). Narre.'; seguir(); return; }
    if (c.v >= c.o.length) {
      c.v = 0; c.rod++; c.def = {}; const mor = st.pj.map((p, i) => p.morrendo && !p.morto ? i : -1).filter(i => i >= 0);
      st.pj.forEach(p => { if (p.louco && --p.louco.turnos <= 0) p.louco = null; });
      mor.forEach(i => pedirTeste(i, 'CON', 'regular', 0, 'Resistir à morte', 'Se falhar, morre.', 'morte')); salvar(); tela();
      narrar('', `Fim da rodada ${c.rod - 1} do combate. Narre em até 80 palavras o que ocorreu, sem encerrar o combate, sem causar dano e sem pedir teste.`); return;
    }
    const v = c.o[c.v];
    if (v.t === 'p') { const p = st.pj[v.i]; if (!vivo(p)) { c.v++; continue; } if (p.louco) { regra(`${p.nome} perde a vez: ${p.louco.efeito}.`); c.v++; continue; } eu = v.i; if (!(c.inim[c.alvo]?.pv > 0)) c.alvo = c.inim.findIndex(e => e.pv > 0); salvar(); tela(); return; }
    const e = c.inim[v.i]; if (e.pv <= 0) { c.v++; continue; } if (e.preso) { e.preso = 0; regra(`${e.nome} se levanta.`); c.v++; continue; }
    const al = st.pj.map((p, i) => i).filter(i => vivo(st.pj[i])), a = al[D(al.length) - 1]; st.pend.push({ k: 'golpe', p: a, e: v.i }); salvar(); tela(); return;
  }
}
const furo = (n, dano, bd, fura) => n >= 4 ? maximo(dano, bd) + (fura ? rolar(dano) : 0) : rolar(dano, bd);
function atacar(t) {
  const c = st.comb, p = st.pj[t.p], e = c.inim[t.dados.e], w = ARMAS[t.dados.w] || ARMAS.Punhos, it = p.itens.find(i => i.nome === t.dados.w);
  if (w.fogo && it) { it.mun--; if (t.res.r >= w.def) { it.trava = true; regra(`${it.nome} trava. É preciso consertar.`); return; } }
  const fere = n => { const d = Math.max(0, furo(n, w.dano, p.bd, w.fura) - e.arm); e.pv = Math.max(0, e.pv - d); regra(`${p.nome} acerta ${e.nome} com ${t.dados.w}: ${d} de dano${e.arm ? ' (armadura ' + e.arm + ')' : ''}.${e.pv ? '' : ' ' + e.nome + ' cai.'}`); };
  if (w.fogo) { t.res.ok ? fere(t.res.n) : regra(`${p.nome} atira e erra ${e.nome}.`); return; }
  const esq = e.esq > e.lutar, r = testar(esq ? e.esq : e.lutar), n = r.ok ? r.n : 1, eu = t.res.ok ? t.res.n : 1;
  if (e.preso) return eu >= 2 ? fere(eu) : regra(`${p.nome} erra.`);
  if (eu >= 2 && (esq ? eu > n : eu >= n)) return fere(eu);
  if (!esq && n >= 2 && n > eu) { regra(`${e.nome} revida.`); ferir(p, furo(n >= 4 ? 3 : n, e.dano, '0')).forEach(regra); } else regra(`${e.nome} ${esq ? 'se esquiva' : 'apara o golpe'}.`);
}
function defender(t) {
  const c = st.comb, p = st.pj[t.p], e = c.inim[t.dados.e], b = (c.def[t.p] || 0) >= 1 ? 1 : 0; c.def[t.p] = (c.def[t.p] || 0) + 1;
  const r = testar(e.lutar, 'regular', (e.tiro && t.res.ok ? -1 : 0) + b), n = r.ok ? r.n : 1, m = t.res.ok ? t.res.n : 1, rev = t.dados.m === 'revidar';
  regra(`${e.nome} ataca ${p.nome}: ${r.r} contra ${e.lutar}, ${NIV[r.n].toLowerCase()}${b ? ', com vantagem por já ter havido defesa nesta rodada' : ''}.`);
  if (n >= 2 && (e.tiro || (rev ? n >= m : n > m))) ferir(p, furo(n, e.dano, '0')).forEach(regra);
  else if (rev && m >= 2 && m > n) { const w = p.itens.find(i => ARMAS[i.nome] && !ARMAS[i.nome].fogo), W = ARMAS[w?.nome || 'Punhos'], d = Math.max(0, rolar(W.dano, p.bd) - e.arm); e.pv = Math.max(0, e.pv - d); regra(`${p.nome} revida com ${w?.nome || 'os punhos'}: ${d} de dano.${e.pv ? '' : ' ' + e.nome + ' cai.'}`); }
  else regra(`${p.nome} escapa do golpe.`);
}

// ---------- Perseguição ----------
const OBST = [['Saltar o vão', 'Saltar'], ['Escalar o muro', 'Escalar'], ['Correr sem olhar para trás', 'CON'], ['Passar pela fresta', 'DES'], ['Derrubar o que houver no caminho', 'FOR'], ['Achar a saída no escuro', 'Encontrar'], ['Atravessar a água', 'Natação']];
function iniciaFuga(e) {
  if (!e) return; const ms = st.pj.filter(vivo).map(p => { const t = testar(p.a.CON); return p.mov + (t.n >= 4 ? 1 : t.ok ? 0 : -1); }), m = Math.min(...ms, 12);
  regra(`Perseguição: ${e.nome} (movimento ${e.mov}) contra o grupo (${m}, já com o teste de CON).`);
  if (e.mov < m - 1) { regra(`${e.nome} fica para trás.`); st.depois = 'O perseguidor era mais lento e ficou para trás. Narre a fuga.'; return; }
  st.fuga = { e, gap: 2, dif: e.mov > m ? 1 : 0, ob: D(OBST.length) - 1 };
}
function corrida(t) { const f = st.fuga; f.rod = (f.rod || 0) + 1; f.gap += (t.res.ok ? (t.res.n >= 3 ? 2 : 1) : -1) - f.dif; if (t.res.n === 0) ferir(st.pj[t.p], rolar('1D3')).forEach(regra); regra(t.res.ok ? 'O grupo ganha terreno.' : 'O tropeço custa caro.'); f.ob = D(OBST.length) - 1; fimFuga(); }
function fimFuga() { const f = st.fuga; if (!f) return false; if ((f.rod || 0) >= 6) f.gap = f.gap >= 2 ? 4 : 0; if (f.gap >= 4) { st.fuga = null; regra(`${f.e.nome} perde o rastro.`); st.depois = 'O grupo escapou da perseguição. Narre onde param e o que deixaram para trás.'; return true; } if (f.gap <= 0) { st.fuga = null; regra(`${f.e.nome} alcança o grupo.`); iniciaCombate([f.e]); return true; } return false; }

// ---------- Tela do jogo ----------
// Para no começo da resposta mais nova, para ler de cima para baixo; em combate, acompanha o fim.
const rola = () => {
  const g = $('log'), f = [...g.children], n = f.findLastIndex(e => e.className === 'n');
  if (n < 0 || f.length - n > 6) { g.scrollTop = g.scrollHeight; return; }
  let a = n; for (let i = n - 1; i >= Math.max(0, n - 3); i--) if (['a', 'c'].includes(f[i].className)) { a = i; break; }
  g.scrollTop = f[a].offsetTop - g.offsetTop - 8;
};
function tela() {
  if (!st) return; $('casa').hidden = true; $('jogo').hidden = false; if (!st.pj[eu]) eu = 0;
  const L = st.locs[st.aqui], k = L.id + Math.floor(st.hora / 2) % 12 + st.clima;
  $('titulo').textContent = st.caso.titulo; if (tela.k !== k) { $('arte').innerHTML = cena(L.tipo, L.id, Math.floor(st.hora % 24), st.clima); tela.k = k; }
  $('onde').textContent = L.nome; $('quando').textContent = `Dia ${Math.floor(st.hora / 24) + 1}, ${relogio(st.hora)}`;
  $('log').innerHTML = (st.nlog ? `<p class="r">${bt('antes', 'Ler desde o começo')}</p>` : '') + st.log.map(e => `<div class="${['c', 'n', 'a', 'r', 'p'].includes(e.k) ? e.k : 'r'}">${e.q ? E(e.q) + ': ' : ''}${E(e.t)}</div>`).join(''); if (pensando && escr) $('log').append(escr); rola();
  document.querySelectorAll('#abas button').forEach(b => b.setAttribute('aria-pressed', b.dataset.x === $('jogo').dataset.aba)); ficha(); lado(); mao();
  const ds = [...new Set(st.pj.map(p => p.dono).filter(d => d && d !== uid && nomes[d] === undefined))]; if (ds.length && usuario) { ds.forEach(d => nomes[d] = ''); usuario.profiles(ds).then(ps => { ds.forEach(d => nomes[d] = ps[d]?.name || ''); if (st && ds.some(d => nomes[d])) { ficha(); mao(); } }).catch(() => { }); }
}
const barra = (n, v, m, c = '') => `<div class="bar ${c}"><span>${n}</span><i><u style="width:${Math.max(0, Math.min(100, v / m * 100)) || 0}%"></u></i><span>${E(v)}/${E(m)}</span></div>`;
function ficha() {
  const p = J(), es = [p.morto && (p.louco ? 'Loucura permanente' : 'Morto'), p.morrendo && 'Morrendo', p.incons && 'Inconsciente', p.grave && 'Ferimento grave', p.louco && !p.morto && 'Surto: ' + p.louco.nome, p.indef && 'Insanidade por tempo indeterminado', p.medo].filter(Boolean);
  const ks = Object.keys(p.per).sort((a, b) => a.localeCompare(b, 'pt'));
  $('ficha').innerHTML = `<div class="quem">${st.pj.map((q, i) => `<button data-a="quem" data-x="${i}" aria-label="${E(q.nome)}" aria-pressed="${i === eu}" class="${q.morto ? 'fora' : ''}">${retrato(q.rosto)}</button>`).join('')}</div>
  <div class="nome">${retrato(p.rosto)}<div><h2>${E(p.nome)}</h2>${E(p.ocup)}, ${E(p.idade)} anos<br><b>$${E(p.din)}</b> · Movimento ${E(p.mov)} · Bônus de dano ${E(p.bd)}</div></div>${!meuPJ(p) ? `<p class="linha"><span>Jogado por ${E(nomes[p.dono] || 'outra pessoa')}.</span><button data-a="porOutro" data-x="${E(p.id)}" style="text-decoration:underline;min-height:44px">Jogar por ${E(p.nome.split(' ')[0])} nesta tela</button></p>` : ''}${es.length ? `<div class="est">${E(es.join('. '))}</div>` : ''}
  ${barra('Vida', p.pv, p.pvMax, 'v')}${barra('Sanidade', p.san, sanMax(p))}${barra('Sorte', p.sorte, 99)}${barra('Magia', p.pm, p.pmMax)}
  <div class="at">${Object.keys(ATR).map(k => `<button data-a="usarPer" data-x="${k}" title="${ATR[k]}"><small>${k}</small><b>${E(p.a[k])}</b><small>${Math.floor(p.a[k] / 2)} · ${Math.floor(p.a[k] / 5)}</small></button>`).join('')}</div>
  <h3>Perícias</h3><small>Clique para usar. Valor, metade e um quinto. O quadrado marcado pode melhorar no fim do caso.</small>${ks.map(k => `<button class="sk" data-a="usarPer" data-x="${E(k)}"><i class="${p.marcas[k] ? 'm' : ''}"></i><span>${E(k)}</span><span><b>${E(p.per[k])}</b> <small>${Math.floor(p.per[k] / 2)} · ${Math.floor(p.per[k] / 5)}</small></span></button>`).join('')}
  ${p.feiticos.length ? `<h3>Feitiços</h3>${p.feiticos.map((f, i) => `<button class="sk" data-a="feitico" data-x="${i}"><i></i><span>${E(f.nome)}<br><small>${E(f.efeito)}</small></span><small>${E(f.pm)} PM</small></button>`).join('')}` : ''}<h3>História</h3><p>${E(p.hist)}</p>`;
}
const IC = { pessoa: '<circle cx="8" cy="5" r="3.500"/><path d="M1 16q1-7 7-7t7 7Z"/>', item: '<path d="M2 6h12v9H2ZM5 6V3h6v3H9.500V4.500h-3V6Z"/>', coisa: '<path d="M8 3Q14 3 16 8Q14 13 8 13Q2 13 0 8Q2 3 8 3Zm0 2a3 3 0 1 0 .01 0Z" fill-rule="evenodd"/>' };
function mapa() {
  const ls = Object.values(st.locs).filter(l => l.reg === st.reg), xs = ls.map(l => l.x), ys = ls.map(l => l.y), x0 = Math.min(...xs) - .6, y0 = Math.min(...ys) - .6, w = Math.max(2.2, Math.max(...xs) - x0 + .6), h = Math.max(1.6, Math.max(...ys) - y0 + .8), W = 108, H = 86, X = l => (l.x - x0) * W, Y = l => (l.y - y0) * H;
  let s = ''; for (const l of ls) for (const i of l.liga) { const o = st.locs[i]; if (o && l.id < o.id && ls.includes(o)) s += `<path d="M${X(l)} ${Y(l)}L${X(o)} ${Y(o)}" stroke="#55706f" stroke-width="2" ${l.vis && o.vis ? '' : 'stroke-dasharray="4 6"'}/>`; }
  const quebra = n => { const a = String(n).split(' '), r = ['']; for (const p of a) { if ((r[r.length - 1] + ' ' + p).length > 13 && r.length < 2) r.push(p); else r[r.length - 1] += ' ' + p; } return r.map(x => x.trim().length > 15 ? x.trim().slice(0, 14) + '…' : x.trim()); };
  for (const l of ls) { const a = l.id === st.aqui, t = quebra(l.nome); s += `<g role="button" tabindex="0" data-a="ir" data-x="${E(l.id)}" aria-label="Ir para ${E(l.nome)}"><circle cx="${X(l)}" cy="${Y(l)}" r="26" fill="transparent"/><circle cx="${X(l)}" cy="${Y(l)}" r="${a ? 12 : 9}" fill="${a ? '#d2543f' : l.vis ? '#d9d1ba' : '#0a1316'}" stroke="${l.seguro ? '#e8d9a8' : '#d9d1ba'}" stroke-width="${l.seguro ? 4 : 2}"/>${t.map((q, i) => `<text x="${X(l)}" y="${Y(l) + 26 + i * 14}" text-anchor="middle">${E(q)}</text>`).join('')}</g>`; }
  return `<svg viewBox="0 0 ${w * W} ${h * H}" width="${Math.round(w * W)}" height="${Math.round(h * H)}" ${$('lado').clientWidth - 30 >= w * W * .72 ? 'style="max-width:100%;height:auto"' : ''}>${s}</svg>`;
}
function lado() {
  const p = J(), L = st.locs[st.aqui], pos = $('lado').scrollTop;
  $('lado').innerHTML = `<h3>Mapa</h3><div id="mapa">${mapa()}</div><p class="fr mini">Clique num lugar para ir ou voltar. Vermelho: onde o grupo está. Vazio: ainda não visitado. Borda clara: lugar para dormir.</p>${Object.keys(st.regs || {}).filter(r => +r !== st.reg).map(r => { const v = Object.values(st.locs).find(l => l.reg === +r && l.vis); return v ? bt('ir', `Viajar para ${E(st.regs[r])}<small>um dia</small>`, v.id, 'it') : ''; }).join('')}${L.seguro || L.loja ? `<div class="linha">${L.seguro ? bt('descansar', 'Descansar aqui') : ''}${L.loja ? bt('loja', 'Comprar') : ''}</div>` : ''}
  <h3>Itens de ${E(p.nome.split(' ')[0])}</h3>${p.itens.map((i, n) => `<button class="it" data-a="item" data-x="${n}"><span>${E(i.nome)}${i.trava ? ' (travada)' : ''}</span><b>${ARMAS[i.nome]?.fogo ? E(i.mun) + '/' + ARMAS[i.nome].cap : i.carga !== undefined ? E(i.carga) + ' usos' : 'x' + E(i.qtd)}</b></button>`).join('') || '<p class="fr">Mãos vazias.</p>'}
  <h3>Pistas</h3>${st.pistas.filter(x => x.c === st.caso.n).reverse().map(x => `<p class="pista">${E(x.t)}</p>`).join('') || '<p class="fr">Nenhuma pista ainda.</p>'}${st.feitos.length ? `<h3>Casos encerrados</h3>${st.feitos.map(f => `<p class="pista"><b>${E(f.titulo)}.</b> ${E(f.final)}</p>`).join('')}` : ''}`;
  $('lado').scrollTop = pos; const c = $('mapa').querySelector('[fill="#d2543f"]'); if (c) { $('mapa').scrollLeft = c.cx.baseVal.value - $('mapa').clientWidth / 2; $('mapa').scrollTop = c.cy.baseVal.value - $('mapa').clientHeight / 2; }
}
const chance = (p, a) => `${E(a.per)} ${alvo(val(p, a.per), a.dif)}%`;
function mao() {
  const m = $('mao'), p = J(), L = st.locs[st.aqui], livre = !pensando && !travado(); $('enviar').disabled = $('texto').disabled = !livre || !!st.pend.length || st.fase !== 'jogo' || !!st.falha || !st.pj.some(vivo);
  if (st.falha) { const c = st.falha.er; m.innerHTML = `<p>${!sample ? 'O narrador não está disponível agora.' : st.falha.msg ? E(st.falha.msg) + ' A campanha está salva.' : 'O narrador perdeu o fio. Nada foi gasto além do que já estava registrado.'}</p>${bt('denovo', 'Tentar de novo', '', 'pri')}`; return; }
  if (!livre) { m.innerHTML = `<p class="fr" style="margin:4px 0">${soLer ? 'Você está assistindo. Para jogar, peça acesso.' : pensando ? 'O narrador escreve…' : 'O narrador responde a outra pessoa da mesa…'}</p>`; return; }
  if (st.pend.length) return carta(m, st.pend[0]);
  if (st.fase === 'entre') { m.innerHTML = `<h3 style="font-size:25px">Caso encerrado</h3><p>${E(st.feitos.at(-1)?.final)}</p>${st.evol ? st.evol.map(x => `<p><b>${E(x.nome)}</b>: ${E(x.t)}</p>`).join('') + `<label>Para onde ir, se quiser escolher<input id="desejo" placeholder="Um navio, uma vila de garimpo, a casa de um parente…" maxlength="200"></label><p class="linha">${bt('novoCaso', 'Viajar e descansar noutro lugar', '', 'pri')}${bt('entrarPJ', 'Trazer outro investigador')}</p>` : bt('evoluir', 'Ver o que cada um aprendeu', '', 'pri')}`; return; }
  if (!st.pj.some(q => !q.morto)) { m.innerHTML = `<p>Não resta ninguém para investigar. O caso continua aberto.</p>${bt('entrarPJ', 'Trazer outro investigador', '', 'pri')}${bt('sair', 'Voltar ao início')}`; return; }
  if (st.comb) { const c = st.comb, v = c.o[c.v]; if (!v || v.t !== 'p') { m.innerHTML = bt('seguir', 'Continuar o combate', '', 'pri'); return; } const q = st.pj[v.i]; if (!meuPJ(q)) { m.innerHTML = espera(q, 'agir no combate'); return; } const ws = ['Punhos', ...q.itens.filter(i => ARMAS[i.nome]).map(i => i.nome)];
    m.innerHTML = `<div class="g"><span>Rodada ${c.rod}. Vez de ${E(q.nome)}. Escolha o alvo:</span>${c.inim.map((e, i) => `<button data-a="mirar" data-x="${i}" class="${i === c.alvo ? 'pri' : ''}" ${e.pv > 0 ? '' : 'disabled'}>${E(e.nome)}<small>${e.pv <= 0 ? 'caído' : e.pv > e.max * .66 ? 'inteiro' : e.pv > e.max * .33 ? 'ferido' : 'por um fio'}</small></button>`).join('')}</div><div class="g"><span>Ação</span>${ws.map(w => { const i = q.itens.find(x => x.nome === w), f = ARMAS[w].fogo; return bt('golpear', `${f ? 'Atirar: ' : 'Golpear: '}${E(w)}<small>${val(q, ARMAS[w].per)}%${f ? ', ' + i.mun + ' balas' : ''}</small>`, w, '', f && (i.mun < 1 || i.trava)); }).join('')}${bt('manobra', `Derrubar<small>${val(q, 'Lutar')}%</small>`)}${bt('fugir', `Fugir<small>${val(q, 'Esquiva')}%</small>`)}${q.itens.some(i => ARMAS[i.nome]?.fogo && (i.trava || i.mun < ARMAS[i.nome].cap)) ? bt('recarregar', 'Recarregar ou destravar') : ''}${bt('socorrer', 'Primeiros socorros')}</div>`; return; }
  if (st.fuga) { const f = st.fuga, o = OBST[f.ob]; m.innerHTML = `<div class="g"><span>${E(f.e.nome)} está a ${f.gap} ${f.gap === 1 ? 'trecho' : 'trechos'}. Com 4, o grupo escapa. Com 0, é alcançado. Rodada ${(f.rod || 0) + 1} de 6.</span>${bt('correr', `${o[0]}<small>${o[1]} ${val(p, o[1])}%</small>`)}${bt('esconder', `Esconder-se<small>Furtividade ${alvo(val(p, 'Furtividade'), 'dificil')}%</small>`)}${bt('encarar', 'Parar e lutar')}</div>`; return; }
  m.innerHTML = `<div class="seg">${['O que fazer', 'Na cena', 'Sempre possível'].map((t, i) => `<button data-a="seg" data-x="${i}" aria-pressed="${m.dataset.s == i}">${t}</button>`).join('')}</div><div class="g" data-g="0"><span>O que ${E(p.nome.split(' ')[0])} faz</span>${st.acoes.map((a, i) => bt('acao', `${E(a.texto)}${a.per ? `<small>${chance(p, a)}</small>` : ''}`, i)).join('')}</div>
  <div class="g" data-g="1"><span>Na cena</span>${(L.objs || []).map((o, i) => `<button class="obj" data-a="objeto" data-x="${i}"><svg width="16" height="16" viewBox="0 0 16 16" fill="#e8d9a8" aria-hidden="true">${IC[o.tipo] || IC.coisa}</svg>${E(o.nome)}</button>`).join('') || '<em class="fr">Nada que se destaque.</em>'}</div>
  <div class="g" data-g="2"><span>Sempre possível</span>${[['Vasculhar o lugar', 'Encontrar'], ['Escutar com atenção', 'Escutar'], ['Esconder-se', 'Furtividade'], ['Ligar as pistas', 'INT']].map(([t, k]) => bt('geral', `${t}<small>${val(p, k)}%</small>`, t + '|' + k)).join('')}${bt('geral', 'Esperar meia hora', 'Esperar meia hora, em silêncio, observando|')}${bt('socorrer', 'Primeiros socorros')}</div>`;
}
const espera = (p, o) => `<p>Aguardando ${E(nomes[p.dono] || 'a outra pessoa')} ${o} com ${E(p.nome)}.</p>${bt('porOutro', `Jogar por ${E(p.nome.split(' ')[0])} nesta tela`, p.id)}`;
function carta(m, t) {
  const p = st.pj[t.p]; if (!meuPJ(p)) { m.innerHTML = espera(p, 'rolar os dados'); return; }
  if (t.k === 'golpe') { const e = st.comb.inim[t.e]; m.innerHTML = `<h3 style="font-size:24px">${E(e.nome)} ataca ${E(p.nome)}</h3><p class="linha">${bt('defesa', `${e.tiro ? 'Jogar-se ao chão' : 'Esquivar'}<small>${val(p, 'Esquiva')}%</small>`, 'esquivar', 'pri')}${e.tiro ? '' : bt('defesa', `Revidar<small>${val(p, 'Lutar')}%</small>`, 'revidar')}</p>`; return; }
  if (t.k === 'san') { m.innerHTML = `<div class="carta"><div class="dado ${t.res && !t.res.ok ? 'ruim' : ''}" id="dado">${t.res ? E(t.res.r) : '?'}</div><div><h3>Teste de Sanidade: ${E(p.nome)}</h3><p>${E(t.m)}</p>${t.res ? `<p><b>${t.res.ok ? 'A mente aguenta.' : 'A mente cede.'}</b> ${E(t.nota)}</p>${bt('sanOk', 'Continuar', '', 'pri')}` : `<p class="fr">Sanidade ${E(p.san)}. Perde ${E(t.s)} se passar e ${E(t.f)} se falhar.</p>${bt('rolarSan', 'Rolar', '', 'pri')}`}</div></div>`; return; }
  const v = val(p, t.per), n = alvo(v, t.dif), r = t.res;
  if (!r) { m.innerHTML = `<div class="carta"><div class="dado" id="dado">?</div><div><h3>${E(t.per)}: ${E(p.nome)}</h3><p>${E(t.texto)}. Precisa tirar <b>${n}</b> ou menos (dificuldade ${NOMEDIF[t.dif]})${t.bonus ? `, com ${Math.abs(t.bonus)} dado de ${t.bonus > 0 ? 'bônus' : 'penalidade'}` : ''}.${t.risco ? ` <span class="fr">Risco: ${E(t.risco)}</span>` : ''}</p>${bt('rolar', 'Rolar os dados', '', 'pri')}</div></div>`; return; }
  const custo = r.r - n, luta = CTXLUTA.includes(t.ctx), pode = !r.ok && r.n > 0 && !t.sorte;
  m.innerHTML = `<div class="carta"><div class="dado ${r.ok ? '' : 'ruim'}">${E(r.r)}</div><div><h3>${NIV[r.n]}${!r.ok && r.n > 1 ? ', mas não basta' : ''}</h3><p>${E(t.per)} ${v}; era preciso ${n} ou menos.${r.todos.length > 1 ? ' Dados: ' + r.todos.join(', ') + '.' : ''}${t.sorte ? ` Gastou ${t.sorte} de Sorte.` : ''}</p><div class="linha">${bt('aceitar', r.ok ? 'Continuar' : 'Aceitar a falha', '', 'pri')}${pode && !t.forcado && custo > 0 && custo <= p.sorte && !['Sorte'].includes(t.per) && t.ctx !== 'morte' && !(r.r >= 100) ? bt('sorte', `Gastar ${custo} de Sorte<small>tem ${p.sorte}</small>`) : ''}${pode && !t.forcado && !luta && t.per !== 'Sorte' ? bt('forcar', 'Forçar a rolagem') : ''}</div>${pode && !t.forcado && !luta ? `<p class="fr mini" style="margin-top:8px">Forçar dá uma segunda chance. Se falhar de novo: ${E(t.risco || 'uma consequência grave, escolhida pelo narrador')}.</p>` : ''}</div></div>`;
}
function girar(f) { const d = $('dado'); if (!d || matchMedia('(prefers-reduced-motion:reduce)').matches) return f(); document.querySelectorAll('#mao button').forEach(b => b.disabled = true); d.classList.add('gira'); const i = setInterval(() => d.textContent = D(100), 55); setTimeout(() => { clearInterval(i); f(); }, 650); }

// ---------- Botões ----------
const vez = () => { const v = st.comb?.o[st.comb.v]; if (v?.t === 'p') eu = v.i; };
const usavel = () => !travado() && !st.pend.length && !st.falha;
const caminho = (a, b) => { const v = { [a]: 0 }, q = [a]; while (q.length) { const c = q.shift(); if (c === b) return v[c]; for (const n of st.locs[c].liga) if (v[n] === undefined && st.locs[n]) { v[n] = v[c] + 1; q.push(n); } } return 1; };
const REGRAS = `<h2>Como se joga</h2><p>1. Clique numa ação, num objeto, num item, numa perícia da ficha ou num lugar do mapa. Se a ação não existir como botão, escreva no campo.</p><p>2. Quando há risco, o jogo pede um d100. Tirar o valor da perícia ou menos é sucesso. Metade é difícil. Um quinto é extremo. 01 é crítico. 100 é desastre; com valor abaixo de 50, de 96 a 100 também.</p><p>3. Se falhar, você pode aceitar, gastar Sorte (1 ponto por ponto que faltou) ou forçar, uma vez, aceitando um risco maior. Em combate não se força.</p><p>4. Perder 5 de Sanidade de uma vez pode causar um surto. Perder um quinto no mesmo dia causa insanidade por tempo indeterminado. Com zero, o investigador sai do jogo.</p><p>5. Perder metade da vida num golpe é ferimento grave. Com ferimento grave e zero de vida, o investigador está morrendo e só Primeiros socorros o estabiliza.</p><p>6. Itens acabam. Atadura, bala, pilha e dinheiro são contados. O que foi usado saiu da ficha.</p><p>7. Perícias usadas com sucesso, sem Sorte, ficam marcadas. No fim do caso, cada marca pode subir a perícia. Depois o grupo viaja, descansa, e outro mistério aparece.</p><p class="fr">Adaptações para jogar sem narrador humano: o grupo anda junto; a perseguição usa uma distância de 0 a 4 e dura até 6 rodadas; quem está morrendo sozinho sobrevive com três testes de CON; em surto, perde a vez no combate.</p><p class="fr">Vigília do Breu é um jogo original. Usa mecânicas de d100 comuns a RPGs de investigação e não é produto oficial de nenhuma editora.</p>`;
const F = {
  fechar, regras: () => dlg(REGRAS + bt('fechar', 'Fechar', '', 'pri')),
  acesso: m => Acesso.abrir(m),
  conta() { if (!uid) return Acesso.abrir('entrar'); dlg(`<h2>Minha conta</h2><p><b>${E(eue.name)}</b> (usuário ${E(Nuvem.eu.usuario)})</p><p>Seus ${meus.length} investigadores são gravados a cada mudança. Só você vê a lista. As campanhas aparecem só para quem participa delas.</p><p class="linha">${st ? '' : bt('verMeus', 'Ver meus investigadores')}${bt('sairConta', 'Sair da conta')}${bt('fechar', 'Fechar', '', 'pri')}</p><details style="margin-top:16px"><summary>Apagar a conta</summary><p>Apaga o cadastro, os investigadores e as campanhas que você criou, também para as outras pessoas. Não tem volta.</p><label>Senha<input id="senhaApagar" type="password" autocomplete="current-password"></label><p>${bt('apagarConta', 'Apagar minha conta')}</p></details>`); },
  async sairConta() { if (st) { sincPJ(); salvar(); await fila; } Acesso.sair().catch(() => avisar('Não consegui sair. Tente de novo.')); },
  apagarConta() { Acesso.apagar($('senhaApagar').value).catch(e => avisar(e.message)); },
  convite() { if (!uid) return Acesso.abrir('cadastrar'); dlg(`<h2>Entrar com um convite</h2><label>Código do convite<input id="cConvite" maxlength="12" autocapitalize="characters" autocomplete="off" placeholder="8 letras e números"></label><p>${bt('usarConvite', 'Entrar na campanha', '', 'pri')}</p>`); },
  usarConvite() { const c = $('cConvite').value.trim(); if (!c) return; fechar(); aceitarConvite(c); },
  convidar() { if (!st?._codigo) return avisar('A campanha ainda está sendo gravada. Tente de novo.'); const u = location.origin + location.pathname + '#convite-' + st._codigo; dlg(`<h2>Jogar com outra pessoa</h2><p>1. Envie este link. Quem abrir cria o cadastro e entra nesta campanha.</p><p class="codigo" style="font-size:17px">${E(u)}</p><p>${bt('copiar', 'Copiar o link', u, 'pri')}</p><p>2. Se preferir, passe só o código: <b>${E(st._codigo)}</b>.</p><h3 style="font-size:24px;margin:16px 0 6px">Nesta campanha</h3>${gente.map(p => `<p><span class="on ${p.online ? 'sim' : ''}"></span>${E(p.nome)}: ${p.online ? 'jogando agora' : 'ausente'}</p>`).join('')}<p class="linha">${st.dono === uid ? bt('novoCodigo', 'Trocar o código') : ''}${bt('fechar', 'Fechar')}</p>`); },
  async copiar(x) { try { await navigator.clipboard.writeText(x); avisar('Link copiado.'); } catch (e) { avisar('Selecione o link e copie.'); } },
  async novoCodigo() { try { st._codigo = (await Nuvem.trocarCodigo(st.id)).codigo; F.convidar(); avisar('O código antigo deixou de funcionar.'); } catch (e) { avisar(e.message); } },
  verMeus() { fechar(); $('secPJ').scrollIntoView({ behavior: 'smooth' }); },
  porOutro(x) { liberados.add(x); const i = st.pj.findIndex(p => p.id === x); if (i >= 0) eu = i; fechar(); tela(); },
  letra(x) { let n = 17; try { n = +localStorage.getItem('vdb-letra') || 17; } catch (e) { } n = Math.max(15, Math.min(25, n + +x)); try { localStorage.setItem('vdb-letra', n); } catch (e) { } document.documentElement.style.setProperty('--letra', n + 'px'); },
 
  novaMesa() { if (pronto && !uid) return Acesso.abrir('cadastrar'); if (!pronto || (db && !carregou)) return avisar('Ainda conectando à sua conta. Tente de novo em alguns segundos.'); if (soLer) return avisar('Você tem acesso só para assistir.'); sel.p = sel.p.filter(n => opcoesPJ().some(p => p.nome === n)); telaNova(); },
  selLugar(x) { sel.l = +x; const y = $('dlg').scrollTop; telaNova(); $('dlg').scrollTop = y; },
  selPJ(x) { const n = opcoesPJ()[x].nome, i = sel.p.indexOf(n); if (i >= 0) sel.p.splice(i, 1); else if (sel.p.length < 4) sel.p.push(n); else avisar('No máximo quatro investigadores.'); const y = $('dlg').scrollTop; telaNova(); $('dlg').scrollTop = y; },
  comecar() { const pj = sel.p.map(n => { const p = opcoesPJ().find(q => q.nome === n), c = p.per['Mitos'] !== undefined ? copia(p) : doPronto(p, novoId()); c.dono = uid; return c; }); $('dlg').style.width = ''; fechar(); if (st) { pj.forEach(p => st.pj.push(p)); return; } criarMesa(COMECOS[sel.l], pj); },
  abrirMesa(x) { const m = mesas.find(m => m.id === x); if (!m) return; entrar(m); },
  pedirApagar(x) { const m = mesas.find(m => m.id === x); const d = m.dono === uid; dlg(`<h2>${d ? 'Apagar campanha' : 'Sair da campanha'}</h2><p>“${E(m.caso.titulo)}” ${d ? 'será apagada para todas as pessoas e não volta' : 'sai da sua lista. Para voltar, use o convite de novo'}. Os investigadores continuam guardados.</p><p class="linha">${bt('apagar', d ? 'Apagar' : 'Sair', x, 'pri')}${bt('fechar', 'Manter')}</p>`); },
  apagar(x) { fechar(); apagarMesa(mesas.find(m => m.id === x)); },
  verPJ(x) { const p = meus.find(p => p.id === x); dlg(`<h2>${E(p.nome)}</h2><div class="linha"><div style="width:110px">${retrato(p.rosto)}</div><p>${E(p.ocup)}, ${E(p.idade)} anos<br>Vida ${E(p.pvMax)}, Sanidade ${E(p.san)}, Sorte ${E(p.sorte)}<br>${E(p.casos)} casos encerrados</p></div><p>${E(p.hist)}</p><p>${Object.entries(p.per).filter(([, v]) => v >= 30).sort((a, b) => b[1] - a[1]).map(([k, v]) => E(k) + ' ' + E(v)).join(', ')}</p><p class="linha">${bt('fechar', 'Fechar', '', 'pri')}${bt('apagarPJ', 'Apagar investigador', x)}</p>`); },
  apagarPJ(x) { const p = meus.find(p => p.id === x); if (!F.apagarPJ.c) { F.apagarPJ.c = 1; setTimeout(() => F.apagarPJ.c = 0, 4000); return avisar(`Clique de novo para apagar ${p.nome} de vez.`); } F.apagarPJ.c = 0; meus = meus.filter(p => p.id !== x); if (db && uid) refPJ(x).delete().catch(() => { }); else LS.del('pj:' + x); fechar(); casa(); },
  criarPJ() { if (pronto && !uid) return Acesso.abrir('cadastrar'); if (!pronto) return avisar('Ainda conectando à sua conta. Tente de novo em alguns segundos.'); if (!cria) { novaCria(); distribuir(); } telaCria(); }, rosto(x) { ler(); cria.rosto[x] = (cria.rosto[x] + 1) % 4; telaCria(); },
  rolarAtr() { ler(); cria.modo = 'rolar';[cria.a, cria.notas] = ajustarIdade(rolarAtributos(), cria.idade); distribuir(); telaCria(); },
  comprarAtr() { ler(); cria.modo = 'comprar'; cria.a = { FOR: 55, CON: 55, TAM: 60, DES: 60, APA: 50, INT: 65, POD: 55, EDU: 60 }; distribuir(); telaCria(); },
  autoPer() { ler(); distribuir(); telaCria(); }, zeraPer() { ler(); cria.per = {}; telaCria(); },
  salvarCria() {
    ler(); const c = contas(), o = OCU[cria.ocup].c, cr = cria.per['Nível de crédito'] || 0, soma = Object.values(cria.a).reduce((x, y) => x + y, 0);
    if (!cria.nome.trim()) return avisar('Falta o nome.'); if (c.rI < 0) return avisar(`Você passou ${-c.rI} pontos do limite de perícias.`); if (cr < o[0] || cr > o[1]) return avisar(`Nível de crédito precisa ficar entre ${o[0]} e ${o[1]}.`); if (cria.modo === 'comprar' && soma > 460) return avisar(`Os atributos somam ${soma}. O limite é 460.`);
    const per = {}; for (const k in cria.per) per[k] = Math.min(90, base(k, cria.a) + cria.per[k]);
    const its = [montarItem('Caderno e lápis'), montarItem('Atadura'), montarItem('Lanterna elétrica')]; if (cria.arma) { its.push(arma(cria.arma)); const m = Object.keys(MUNICAO).find(k => MUNICAO[k][0] === cria.arma); if (m) its.push(montarItem(m)); }
    const p = criar({ id: novoId(), nome: cria.nome.trim(), ocup: cria.ocup, idade: cria.idade, a: cria.a, per, itens: its, hist: cria.hist, rosto: cria.rosto }); p.dono = uid; guardarPJ(p); cria = null; fechar(); avisar(p.nome + (uid && db ? ' foi guardado no seu login.' : ' foi guardado neste navegador.')); if (st) return F.entrarPJ(); casa(); sel.p = [...new Set([p.nome, ...sel.p])].slice(0, 4);
  },
  seg(x) { $('mao').dataset.s = x; mao(); },
  aba(x) { $('jogo').dataset.aba = x; tela(); if (!estreita.matches && x === 'cena') $('jogo').dataset.aba = 'lado'; },
  menu: () => dlg(`<h2>Menu</h2><p class="fr">A campanha e os investigadores são salvos a cada ação.</p><p class="linha">Tamanho do texto ${bt('letra', 'Menor', '-1')}${bt('letra', 'Maior', '1')}</p><div class="linha">${bt('convidar', 'Convidar outra pessoa')}${bt('conta', 'Minha conta')}${bt('entrarPJ', 'Trazer outro investigador')}${bt('antes', 'Ler a história toda')}${bt('regras', 'Como se joga')}${bt('sair', 'Salvar e voltar ao início')}${bt('fechar', 'Continuar jogando', '', 'pri')}</div>`),
  sair() { if (pensando) return avisar('Espere o narrador terminar esta resposta.'); fechar(); deixar(); irPara('inicio'); },
  entrarPJ() { const l = opcoesPJ().filter(p => !st.pj.some(q => q.nome === p.nome)); dlg(`<h2>Quem chega</h2><div class="roda">${l.map(p => cartaoPJ(p, 'chega', p.nome)).join('')}</div><p class="linha">${bt('criarPJ', 'Criar investigador')}${bt('fechar', 'Voltar')}</p>`); },
  chega(x) { if (travado()) return; if (st.pj.filter(p => !p.morto).length >= 4) return avisar('A mesa já tem quatro investigadores.'); const p = opcoesPJ().find(q => q.nome === x), c = p.per['Mitos'] !== undefined ? copia(p) : doPronto(p, novoId()); c.dono = uid; st.pj.push(c); eu = st.pj.length - 1; guardarPJ(c); fechar(); if (st.comb) st.comb.o.push({ t: 'p', i: eu, d: 0 }); diz('r', c.nome + ' entra na história.'); if (st.fase === 'jogo' && !st.comb && !st.fuga && !st.pend.length) { tela(); narrar('', `${c.nome} (${c.ocup}) chega ao local e se junta ao caso. Narre a chegada e dê um motivo plausível.`); } else { salvar(); tela(); } },
  async antes() { let b = []; if (st.nlog) b = db ? (await db.collection(`mesas/${st.id}/log`).orderBy('n').limit(1000).get().catch(() => ({ docs: [] }))).docs.map(d => d.data()) : LS.lista(`log:${st.id}:`).sort((a, b) => a.n - b.n); dlg(`<h2>A história até aqui</h2><div id="tudo" style="font-family:Spectral,Georgia,serif">${[...b.flatMap(x => x.e), ...st.log].map(e => e.k === 'c' ? `<h3 style="font-size:26px;margin-top:18px">${E(e.t)}</h3>` : `<p style="white-space:pre-line">${e.q ? '<i>' + E(e.q) + ':</i> ' : ''}${E(e.t)}</p>`).join('')}</div>${bt('fechar', 'Fechar', '', 'pri')}`); },
  quem(x) { eu = +x; tela(); }, denovo() { const f = st.falha; if (!f || travado()) return; if (!sample) return avisar('O narrador ainda não está disponível.'); narrar(f.quem, f.texto, f.info, f.caso); }, seguir,
  acao(x) { agir(eu, st.acoes[x]); }, geral(x) { const [t, k] = x.split('|'); agir(eu, { texto: t, per: k || null }); },
  objeto(x) {
    const o = st.locs[st.aqui].objs[x], p = J(), b = (t, k, d) => bt('fazer', `${t}${k ? `<small>${k} ${alvo(val(p, k), d || 'regular')}%</small>` : ''}`, [`${t}: ${o.nome}`, k || '', d || ''].join('|'));
    dlg(`<h2>${E(o.nome)}</h2><p>${E(o.desc)}</p><div class="linha">${o.tipo === 'pessoa' ? b('Conversar') + b('Encantar', 'Charme') + b('Persuadir com argumentos', 'Persuasão') + b('Enganar', 'Lábia') + b('Intimidar', 'Intimidação') + b('Ler as intenções', 'Psicologia') + b('Seguir sem ser visto', 'Furtividade') + b('Furtar algo', 'Prestidigitação', 'dificil') + b('Atacar') : b('Examinar', 'Encontrar') + (o.tipo === 'item' ? b('Pegar') : b('Tocar') + b('Abrir ou acionar') + b('Forçar', 'FOR') + b('Destrancar', 'Chaveiro')) + b('Lembrar algo sobre isto', 'História') + b('Procurar sinal oculto', 'Ocultismo') + b('Destruir', 'FOR')}</div><p><label>Outra coisa com isto<input id="livre" maxlength="200" placeholder="Escreva a ação"></label></p><p class="linha">${bt('fazerLivre', 'Fazer', o.nome, 'pri')}${bt('fechar', 'Voltar')}</p>`);
  },
  fazer(x) { const [t, k, d] = x.split('|'); agir(eu, { texto: t, per: k || null, dif: d || 'regular' }); },
  fazerLivre(x) { const t = $('livre').value.trim(); if (t) agir(eu, { texto: `${t} (${x})` }); },
  usarPer(x) { const p = J(); if (!usavel() || st.comb || st.fuga || st.fase !== 'jogo') return avisar('Agora não dá para usar perícias livremente.'); dlg(`<h2>Usar ${E(ATR[x] || x)}</h2><p>${E(p.nome)} tem ${val(p, x)}%.</p><label>Para quê<input id="livre" maxlength="200" placeholder="Ex.: ler a inscrição na pedra"></label><p class="linha">${bt('usarPerOk', 'Tentar', x, 'pri')}${bt('fechar', 'Voltar')}</p>`); },
  usarPerOk(x) { const t = $('livre').value.trim(); if (!t) return avisar('Escreva para que quer usar.'); agir(eu, { texto: `${t}`, per: x }); },
  ir(x) {
    if (x === st.aqui || !usavel() || st.fase !== 'jogo') return; if (st.comb || st.fuga) return avisar('Não dá para sair andando agora.'); if (!st.pj.some(vivo)) return;
    const de = st.locs[st.aqui], L = st.locs[x], n = caminho(st.aqui, x), longe = L.reg !== st.reg, tr = longe ? 24 : n * .3; if (longe) { st.reg = L.reg; st.lugar = st.regs?.[L.reg] || st.lugar; }
    const ja = L.vis; st.hora += tr; st.aqui = x; L.vis = true; diz('a', `Ir para ${L.nome}`, J().nome); const lz = st.pj.flatMap(p => p.itens).find(i => i.carga > 0); if (lz && (st.hora % 24 >= 19 || st.hora % 24 < 5 || ['cripta', 'porao', 'caverna'].includes(L.tipo))) { lz.carga--; if (!lz.carga) regra('A lanterna se apaga. Precisa de pilha.'); else st.avisos.push('A lanterna do grupo está acesa.'); }
    $('jogo').dataset.aba = estreita.matches ? 'cena' : $('jogo').dataset.aba; tela(); narrar(J().nome, `O grupo saiu de ${de.nome} e ${ja ? 'voltou a' : 'chegou pela primeira vez a'} ${L.nome}. O deslocamento já foi feito e o tempo já passou; não use "mover". Descreva o lugar${ja ? ' como ficou, com o que mudou' : ''}.`);
  },
  descansar() { const v = st.pj.filter(p => !p.morto).length; dlg(`<h2>Descansar</h2><p>O tempo passa também para quem está do outro lado do mistério.</p><div class="linha">${bt('dormir', `Dormir até de manhã<small>$${v}, +1 de vida, magia cheia</small>`, '1', 'pri')}${bt('dormir', `Convalescer uma semana<small>$${v * 7}, cura ferimento grave</small>`, '7')}${bt('fechar', 'Voltar')}</div>`); },
  dormir(x) {
    if (!usavel() || st.fase !== 'jogo') return; const n = +x, v = st.pj.filter(p => !p.morto); let c = v.length * n; if (v.reduce((s, p) => s + p.din, 0) < c) return avisar('O dinheiro do grupo não paga a hospedagem.');
    for (const p of v) { const k = Math.min(p.din, c); p.din -= k; c -= k; } st.hora = Math.floor(st.hora / 24 + (st.hora % 24 < 6 ? 0 : 1)) * 24 + 7 + (n - 1) * 24;
    for (const p of v) { let g = 0; if (p.grave) { if (n === 7) { const t = testar(p.a.CON); if (t.ok) { p.grave = false; g = curar(p, rolar(t.n >= 4 ? '2D3' : '1D3')); } } } else g = curar(p, n); if (n === 7) { const t = testar(p.san); if (t.ok) { const s = rolar('1D6'); p.san = Math.min(sanMax(p), p.san + s); regra(`${p.nome} recupera ${s} de Sanidade.`); } } p.pm = p.pmMax; p.sanDia = p.san; regra(`${p.nome} recupera ${g} de vida${p.grave ? ', mas o ferimento segue grave' : ''}.`); }
    fechar(); guardarTodos(); tela(); narrar('', `${n === 1 ? 'A noite passou' : 'Uma semana passou'} em repouso. Já é manhã do novo dia. Narre um sonho ou sinal, e o que a ameaça avançou nesse intervalo.`);
  },
  loja() { const L = st.locs[st.aqui], p = J(); L.est = L.est || Object.fromEntries([...LOJA.map(i => [i[0], D(3)]), ...Object.keys(ARMAS).slice(1).map(k => [k, D(3) === 1 ? 1 : 0])]); dlg(`<h2>Comprar</h2><p>${E(p.nome)} tem $${E(p.din)}. O estoque não se renova neste caso.</p>${[...LOJA.map(i => [i[0], i[1], i[3]]), ...Object.keys(ARMAS).slice(1).map(k => [k, ARMAS[k].preco, 'Dano ' + ARMAS[k].dano.replace('+BD', ' + bônus de dano')])].filter(i => L.est[i[0]] > 0).map(i => `<button class="it" data-a="comprar" data-x="${E(i[0])}|${i[1]}" ${p.din < i[1] ? 'disabled' : ''}><span>${E(i[0])}<br><span class="fr mini">${E(i[2])}</span></span><b>$${i[1]} <span class="fr">(${L.est[i[0]]})</span></b></button>`).join('')}<p>${bt('fechar', 'Sair da loja', '', 'pri')}</p>`); },
  comprar(x) { if (travado()) return; const [n, c] = x.split('|'), p = J(), L = st.locs[st.aqui]; if (p.din < +c || !(L.est[n] > 0) || (p.itens.length >= 24)) return; p.din -= +c; L.est[n]--; darItem(p, n, 1, 'objeto', ''); salvar(); lado(); ficha(); F.loja(); },
  item(x) {
    const p = J(), i = p.itens[x], w = ARMAS[i.nome], o = st.pj.filter(q => q !== p && !q.morto);
    dlg(`<h2>${E(i.nome)}</h2><p>${E(i.desc)}</p><div class="linha">${i.tipo === 'cura' || i.tipo === 'medicina' ? st.pj.map((q, k) => q.morto ? '' : bt('curar', 'Usar em ' + E(q.nome), x + '|' + k, '', q.pv >= q.pvMax && !q.morrendo)).join('') : i.tipo === 'tomo' ? bt('estudar', 'Estudar por oito horas', x, 'pri') : w?.fogo ? bt('recarregar', i.trava ? 'Destravar' : 'Recarregar', x) : i.nome === 'Pilha de lanterna' ? bt('pilha', 'Trocar a pilha da lanterna', x) : ''}${o.map(q => bt('dar', 'Entregar a ' + E(q.nome), x + '|' + st.pj.indexOf(q))).join('')}${bt('largar', 'Deixar aqui', x)}</div>${i.tipo === 'cura' || i.tipo === 'medicina' ? '' : `<p><label>Usar de outro jeito<input id="livre" maxlength="200" placeholder="Ex.: usar para abrir o caixote"></label></p>`}<p class="linha">${i.tipo === 'cura' || i.tipo === 'medicina' ? '' : bt('usarItem', i.tipo === 'consumivel' ? 'Usar e gastar 1' : 'Usar', x, 'pri')}${bt('fechar', 'Voltar')}</p>`);
  },
  usarItem(x) { const p = J(), i = p.itens[x], t = $('livre').value.trim(); if (!usavel() || st.comb || st.fuga || st.fase !== 'jogo') return avisar('Agora não dá para usar este item assim.'); if (!t) return avisar('Escreva como quer usar.'); if (i.tipo === 'consumivel') { gastar(p, i); st.avisos.push(`${p.nome} gastou 1 ${i.nome} (já descontado da ficha; não use o efeito "perde").`); } agir(eu, { texto: `Usar ${i.nome}: ${t}` }); },
  dar(x) { if (travado()) return; const [a, b] = x.split('|'), p = J(), i = p.itens[a], q = st.pj[b]; if (i.qtd > 1) { i.qtd--; darItem(q, i.nome, 1, i.tipo, i.desc); } else { p.itens.splice(a, 1); const j = !ARMAS[i.nome] && i.carga === undefined && q.itens.find(k => k.nome === i.nome); if (j) j.qtd++; else q.itens.push(i); } regra(`${p.nome} entrega ${i.nome} a ${q.nome}.`); fechar(); salvar(); tela(); },
  largar(x) { if (travado()) return; const p = J(), i = p.itens[x], L = st.locs[st.aqui]; L.objs.push({ nome: i.nome + (i.qtd > 1 ? ' x' + i.qtd : ''), tipo: 'item', desc: 'Deixado aqui por ' + p.nome + '.' }); p.itens.splice(x, 1); regra(`${p.nome} deixa ${i.nome} neste lugar.`); fechar(); salvar(); tela(); },
  pilha(x) { const p = J(), l = st.pj.flatMap(q => q.itens).find(i => i.carga !== undefined); if (!l) return avisar('O grupo não tem lanterna.'); if (l.carga >= 6) return avisar('A pilha ainda está cheia.'); l.carga = 6; gastar(p, p.itens[x]); fechar(); salvar(); tela(); },
  recarregar(x) { vez(); const p = J(), i = x !== '' && x !== undefined ? p.itens[x] : p.itens.find(i => ARMAS[i.nome]?.fogo && (i.trava || i.mun < ARMAS[i.nome].cap)); if (!i || travado() || st.pend.length || st.fuga) return; if (st.comb && !(st.comb.o[st.comb.v]?.t === 'p')) return; if (i.trava) { i.trava = false; regra(`${p.nome} destrava ${i.nome}.`); } else { const m = p.itens.find(k => MUNICAO[k.nome]?.[0] === i.nome); if (!m) return avisar('Sem munição para esta arma.'); if (i.mun >= ARMAS[i.nome].cap) return avisar('A arma já está carregada.'); i.mun = ARMAS[i.nome].cap; gastar(p, m); regra(`${p.nome} recarrega ${i.nome}.`); } fechar(); if (st.comb) { proximo(); seguir(); } else { salvar(); tela(); } },
  socorrer() { vez(); const p = J(), k = p.itens.findIndex(i => i.tipo === 'cura'); if (k < 0) return avisar(p.nome + ' não tem atadura.'); const f = st.pj.filter(q => !q.morto && (q.pv < q.pvMax || q.morrendo) && q.socorro); if (!f.length) return avisar('Ninguém tem ferimento novo para tratar.'); dlg(`<h2>Primeiros socorros</h2><p>Gasta 1 atadura. Cada ferimento aceita uma tentativa. ${E(p.nome)} tem ${val(p, 'Primeiros socorros')}%.</p><div class="linha">${f.map(q => bt('curar', `Tratar ${E(q.nome)}<small>${q.pv}/${q.pvMax}</small>`, k + '|' + st.pj.indexOf(q), 'pri')).join('')}${bt('fechar', 'Voltar')}</div>`); },
  curar(x) { vez(); const [a, b] = x.split('|').map(Number), p = J(), i = p.itens[a], q = st.pj[b], med = i.tipo === 'medicina'; if (!usavel() || !vivo(p) || st.fuga) return avisar('Agora não dá.'); if (med && st.comb) return avisar('Medicina leva uma hora. Use uma atadura.'); if (!(med ? q.medico : q.socorro)) return avisar('Este ferimento já recebeu esse cuidado.'); gastar(p, i); fechar(); pedirTeste(eu, med ? 'Medicina' : 'Primeiros socorros', 'regular', 0, 'Tratar ' + q.nome, '', med ? 'medicina' : 'socorro', { a: b }); salvar(); tela(); },
  estudar(x) { const p = J(), i = p.itens[x]; if (!usavel() || st.comb || st.fuga || st.fase !== 'jogo') return; if (!st.locs[st.aqui].seguro) return avisar('Só dá para estudar num lugar seguro.'); if (i.lido) return avisar('Já foi estudado.'); i.lido = true; fechar(); pedirTeste(eu, 'Línguas antigas', 'regular', 0, 'Estudar ' + i.nome, 'compreender mal o texto', 'tomo', { n: i.nome }); salvar(); tela(); },
  feitico(x) { const p = J(), f = p.feiticos[x]; if (!usavel() || st.comb || st.fuga || st.fase !== 'jogo') return avisar('Agora não há tempo para isso.'); if (p.pm < f.pm) return avisar('Falta magia. Ela volta com o descanso.'); p.pm -= f.pm; perderSan(p, rolar(f.san)).forEach(regra); agir(eu, { texto: `Conjurar ${f.nome} (${f.efeito})`, per: 'POD', risco: 'o que atende ao chamado não é o que foi chamado' }); },
  mirar(x) { st.comb.alvo = +x; mao(); },
  golpear(x) { const c = st.comb, i = c?.o[c.v]?.i; if (travado() || st.pend.length || i === undefined) return; const e = c.inim[c.alvo], w = ARMAS[x]; pedirTeste(i, w.per, 'regular', (e.preso ? 1 : 0), `${w.fogo ? 'Atirar em' : 'Golpear'} ${e.nome}`, '', 'atk', { e: c.alvo, w: x }); salvar(); mao(); },
  manobra() { const c = st.comb, p = st.pj[c.o[c.v].i], e = c.inim[c.alvo]; if (travado()) return; pedirTeste(c.o[c.v].i, 'Lutar', 'regular', p.a.FOR >= 80 ? 1 : p.a.FOR < 45 ? -1 : 0, 'Derrubar ' + e.nome, '', 'manobra', { e: c.alvo }); salvar(); mao(); },
  fugir() { const c = st.comb; if (travado()) return; pedirTeste(c.o[c.v].i, 'Esquiva', 'regular', 0, 'Romper o combate e fugir com o grupo', '', 'fugir'); salvar(); mao(); },
  correr() { const o = OBST[st.fuga.ob]; if (!vivo(J())) return avisar('Escolha alguém de pé.'); pedirTeste(eu, o[1], 'regular', 0, o[0], 'o perseguidor ganha terreno', 'corrida'); salvar(); mao(); },
  esconder() { if (!vivo(J())) return avisar('Escolha alguém de pé.'); pedirTeste(eu, 'Furtividade', 'dificil', 0, 'Esconder-se do perseguidor', 'o perseguidor ganha dois trechos', 'esconder'); salvar(); mao(); },
  encarar() { const e = st.fuga.e; st.fuga = null; iniciaCombate([e]); seguir(); },
  defesa(x) { const t = st.pend.shift(); pedirTeste(t.p, x === 'revidar' ? 'Lutar' : 'Esquiva', 'regular', 0, x === 'revidar' ? 'Revidar o golpe' : 'Escapar do golpe', '', 'def', { e: t.e, m: x }); F.rolar(); },
  rolar() { const t = st.pend[0]; if (!t || t.res || girar.on) return; girar.on = 1; mao(); girar(() => { girar.on = 0; t.res = testar(val(st.pj[t.p], t.per), t.dif, t.bonus); salvar(); mao(); }); },
  sorte() { const t = st.pend[0], p = st.pj[t.p], n = alvo(val(p, t.per), t.dif), c = t.res.r - n; if (t.sorte || c <= 0 || c > p.sorte) return; p.sorte -= c; t.sorte = c; t.res.r = n; t.res.n = EXIGE[t.dif]; t.res.ok = true; salvar(); mao(); ficha(); },
  forcar() { const t = st.pend[0]; if (t.forcado || t.res.ok || t.res.n === 0) return; t.forcado = true; t.res = null; diz('r', `${st.pj[t.p].nome} força a rolagem.`); F.rolar(); },
  aceitar() { const t = st.pend[0]; if (!t?.res || travado()) return; st.pend.shift(); const p = st.pj[t.p]; if (t.res.ok && !t.sorte && t.bonus <= 0 && PER[t.per] !== undefined && !['Mitos', 'Nível de crédito'].includes(t.per)) p.marcas[t.per] = 1; diz('r', `${p.nome}, ${descr(t)}.`); const r = RES[t.ctx](t); if (r !== true) seguir(); },
  rolarSan() { const t = st.pend[0]; if (!t || t.res || girar.on) return; girar.on = 1; girar(() => { girar.on = 0; const p = st.pj[t.p], r = testar(p.san), n = r.n === 0 ? maximo(t.f) : rolar(r.ok ? t.s : t.f), ns = perderSan(p, n); t.res = r; t.nota = ns.join(' '); ns.forEach(regra); if (p.morto) guardarPJ(p); salvar(); mao(); ficha(); }); },
  sanOk() { st.pend.shift(); if (!vivo(J())) { const i = st.pj.findIndex(vivo); if (i >= 0) eu = i; } const l = !st.comb && st.pj.find(p => p.louco && !p.morto); if (!st.pend.length && l && !st.depois) st.depois = `${l.nome} sofreu um surto (${l.louco.nome}: ${l.louco.efeito}). Narre o surto, o tempo perdido e as consequências.`; tela(); seguir(); },
  evoluir() { if (st.evol || travado()) return; st.evol = st.pj.filter(p => !p.morto).map(p => { const s = rolar('1D6') + 2; p.san = Math.min(sanMax(p), p.san + s); const l = evoluir(p), g = l.filter(x => x[3]); p.pv = p.pvMax; p.grave = p.incons = p.morrendo = false; p.pm = p.pmMax; p.din += 10 + Math.floor(p.per['Nível de crédito'] / 2); p.sanDia = p.san; return { nome: p.nome, t: `recupera ${s} de Sanidade pelo caso. ${g.length ? g.map(x => `${x[0]} +${x[3]}`).join(', ') + '.' : 'Nenhuma perícia subiu.'} Semanas de repouso curam o corpo e trazem algum dinheiro.` }; }); guardarTodos(); salvar(); tela(); },
  novoCaso() { if (travado()) return; if (!st.pj.some(p => !p.morto)) return avisar('Traga outro investigador antes.'); const d = $('desejo')?.value.trim() || ''; st.comb = st.fuga = null; st.pend = []; st.pj = st.pj.filter(p => !p.morto); eu = 0; narrar('', d, '', true); }
};
function ler() { if (!$('cNome')) return; cria.nome = $('cNome').value; cria.hist = $('cHist').value; cria.arma = $('cArma').value; cria.idade = lim($('cIdade').value, 15, 89, 28); cria.ocup = $('cOcup').value; if (cria.modo === 'comprar') document.querySelectorAll('[data-atr]').forEach(e => cria.a[e.dataset.atr] = lim(e.value, 15, 90, 50)); lerPer(); }
const lerPer = () => document.querySelectorAll('[data-per]').forEach(e => { const v = lim(e.value, 0, 90 - base(e.dataset.per, cria.a), 0); if (v) cria.per[e.dataset.per] = v; else delete cria.per[e.dataset.per]; });

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; e.preventDefault(); F[b.dataset.a]?.(b.dataset.x); });
document.addEventListener('keydown', e => { const g = e.target.closest?.('g[data-a]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); F[g.dataset.a](g.dataset.x); } if (e.target.id === 'texto' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('fala').requestSubmit(); } });
$('fala').addEventListener('submit', e => { e.preventDefault(); const t = $('texto').value.trim(); if (!t || !st || !usavel() || st.fase !== 'jogo') return; if (!vivo(J())) return avisar(J().nome + ' não pode agir agora.'); $('texto').value = ''; if (st.comb) { const c = st.comb; vez(); if (c.o[c.v]?.t !== 'p' || !meuPJ(J())) return; regra(`${J().nome} usa a vez para: ${t}`); proximo(); seguir(); return; } if (st.fuga) { $('texto').value = t; return avisar('Durante a perseguição, escolha uma das opções.'); } agir(eu, { texto: t }); });
$('dlg').addEventListener('input', e => { if (e.target.dataset.per) { lerPer(); mostraPts(); const k = e.target.dataset.per; document.querySelector(`[data-t="${CSS.escape(k)}"]`).textContent = base(k, cria.a) + (cria.per[k] || 0); } });
$('dlg').addEventListener('change', e => { if (e.target.id === 'cOcup') { ler(); distribuir(); telaCria(); } if (e.target.id === 'cIdade' && cria.modo === 'rolar') { ler();[cria.a, cria.notas] = ajustarIdade(rolarAtributos(), cria.idade); distribuir(); telaCria(); } if (e.target.dataset.atr) { ler(); telaCria(); } });
$('dlg').addEventListener('click', e => { if (e.target === $('dlg') && !$('cNome')) { const r = $('dlg').getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) fechar(); } });
estreita.addEventListener('change', () => { if (st) { $('jogo').dataset.aba = 'cena'; tela(); } });
addEventListener('hashchange', rota);
Nuvem.presenca((l, ok, msg) => {
  if (!ok) { status('Sem conexão'); if (msg) Acesso.abrir('entrar', msg); return; } if ($('salvo').textContent === 'Sem conexão') status('Conectado');
  gente = l; l.forEach(p => { nomes[p.id] = p.nome; }); const o = l.filter(p => p.id !== uid), g = $('mesaGente'); if (!st) return; g.hidden = false;
  const h = o.length ? o.map(p => `<span class="on ${p.online ? 'sim' : ''}"></span>${E(p.nome)}`).join(' ') : 'Convidar'; if (g.innerHTML !== h) { const antes = presenca.o; g.innerHTML = h; g.setAttribute('aria-label', o.length ? o.map(p => p.nome + (p.online ? ' online' : ' ausente')).join(', ') : 'Convidar outra pessoa'); const novos = o.filter(p => p.online && !antes[p.id]); if (novos.length) avisar(novos.map(p => p.nome).join(' e ') + ' está na mesa.'); presenca.o = Object.fromEntries(o.map(p => [p.id, p.online])); }
});
F.letra(0);
$('dlg').addEventListener('close', () => $('dlg').style.width = '');
iniciar();
}
