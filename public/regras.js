// Motor de regras: dados, perícias, criação de investigador, dano, sanidade e evolução.
// Não toca na tela. O narrador nunca rola dados: tudo passa por aqui.

const D = n => 1 + Math.floor(Math.random() * n);

// Avalia expressões como "1D6+2", "2d6", "3", "1D4+BD"
function rolar(expr, bd = '0') {
  const s = String(expr ?? '0').toUpperCase().replace(/\s/g, '').replace(/BD/g, '(' + bd + ')').replace(/[()]/g, '').replace(/\+-/g, '-');
  let total = 0;
  for (const m of s.matchAll(/([+-]?)(\d*)(D?)(\d*)/g)) {
    if (!m[0]) continue;
    const sinal = m[1] === '-' ? -1 : 1;
    if (m[3]) {
      const q = Math.min(+m[2] || 1, 20), f = Math.min(+m[4] || 6, 100);
      for (let i = 0; i < q; i++) total += sinal * D(f);
    } else total += sinal * (+m[2] || 0);
  }
  return Math.max(0, Math.min(500, total));
}
function maximo(expr, bd = '0') {
  const s = String(expr).toUpperCase().replace(/BD/g, bd).replace(/\+-/g, '-');
  let t = 0;
  for (const m of s.matchAll(/([+-]?)(\d*)(D?)(\d*)/g)) {
    if (!m[0]) continue;
    const sg = m[1] === '-' ? -1 : 1;
    t += m[3] ? (sg > 0 ? (+m[2] || 1) * (+m[4] || 6) : -(+m[2] || 1)) : sg * (+m[2] || 0);
  }
  return Math.max(0, t);
}

const ATR = { FOR: 'Força', CON: 'Constituição', TAM: 'Tamanho', DES: 'Destreza', APA: 'Aparência', INT: 'Inteligência', POD: 'Poder', EDU: 'Educação' };

// Perícia: valor inicial (texto = calculado a partir de um atributo)
const PER = {
  'Antropologia': 1, 'Armas longas': 25, 'Arqueologia': 1, 'Arremessar': 20, 'Arte e ofício': 5, 'Avaliação': 5,
  'Cavalgar': 5, 'Charme': 15, 'Chaveiro': 1, 'Ciência': 1, 'Condução': 20, 'Contabilidade': 5, 'Direito': 5, 'Disfarce': 5,
  'Eletricidade': 10, 'Encontrar': 25, 'Escalar': 20, 'Escutar': 20, 'Esquiva': 'DES/2', 'Furtividade': 20, 'História': 5,
  'Intimidação': 15, 'Lábia': 5, 'Língua materna': 'EDU', 'Línguas antigas': 1, 'Lutar': 25, 'Maquinário': 1, 'Mecânica': 10,
  'Medicina': 1, 'Mitos': 0, 'Mundo natural': 10, 'Natação': 20, 'Navegação': 10, 'Nível de crédito': 0, 'Ocultismo': 5,
  'Persuasão': 10, 'Pesquisa': 20, 'Pilotar': 1, 'Pistolas': 20, 'Prestidigitação': 10, 'Primeiros socorros': 30,
  'Psicanálise': 1, 'Psicologia': 10, 'Rastrear': 10, 'Saltar': 20, 'Sobrevivência': 10
};
const base = (p, a) => PER[p] === 'EDU' ? a.EDU : PER[p] === 'DES/2' ? Math.floor(a.DES / 2) : PER[p] || 0;

// Ocupações: fórmula de pontos, perícias da ocupação e faixa de crédito
const OCU = {
  'Antiquária(o)': { f: ['EDU', 4], c: [30, 70], p: ['Avaliação', 'Arte e ofício', 'História', 'Pesquisa', 'Línguas antigas', 'Encontrar', 'Persuasão', 'Ocultismo'] },
  'Bibliotecária(o)': { f: ['EDU', 4], c: [9, 35], p: ['Contabilidade', 'Pesquisa', 'Línguas antigas', 'Língua materna', 'História', 'Ocultismo', 'Psicologia', 'Encontrar'] },
  'Detetive particular': { f: ['EDU', 2, 'DES', 2], c: [9, 30], p: ['Arte e ofício', 'Disfarce', 'Direito', 'Pesquisa', 'Lábia', 'Psicologia', 'Encontrar', 'Pistolas'] },
  'Enfermeira(o)': { f: ['EDU', 4], c: [9, 30], p: ['Ciência', 'Primeiros socorros', 'Escutar', 'Medicina', 'Persuasão', 'Psicologia', 'Encontrar', 'Furtividade'] },
  'Estivador(a)': { f: ['EDU', 2, 'FOR', 2], c: [5, 25], p: ['Escalar', 'Condução', 'Lutar', 'Mecânica', 'Maquinário', 'Arremessar', 'Natação', 'Intimidação'] },
  'Fotógrafa(o)': { f: ['EDU', 4], c: [9, 30], p: ['Arte e ofício', 'Charme', 'Encontrar', 'Furtividade', 'Lábia', 'Psicologia', 'Ciência', 'Escalar'] },
  'Jornalista': { f: ['EDU', 4], c: [9, 30], p: ['Arte e ofício', 'História', 'Pesquisa', 'Língua materna', 'Lábia', 'Psicologia', 'Encontrar', 'Furtividade'] },
  'Médica(o)': { f: ['EDU', 4], c: [30, 80], p: ['Primeiros socorros', 'Medicina', 'Ciência', 'Línguas antigas', 'Psicologia', 'Persuasão', 'Pesquisa', 'Psicanálise'] },
  'Mateira(o)': { f: ['EDU', 2, 'DES', 2], c: [5, 25], p: ['Armas longas', 'Rastrear', 'Mundo natural', 'Sobrevivência', 'Navegação', 'Furtividade', 'Escalar', 'Escutar'] },
  'Ocultista': { f: ['EDU', 4], c: [9, 65], p: ['Antropologia', 'História', 'Pesquisa', 'Ocultismo', 'Línguas antigas', 'Psicologia', 'Lábia', 'Prestidigitação'] },
  'Policial': { f: ['EDU', 2, 'FOR', 2], c: [9, 30], p: ['Lutar', 'Pistolas', 'Primeiros socorros', 'Direito', 'Intimidação', 'Psicologia', 'Encontrar', 'Condução'] },
  'Professor(a)': { f: ['EDU', 4], c: [20, 70], p: ['Pesquisa', 'Línguas antigas', 'Língua materna', 'História', 'Ciência', 'Psicologia', 'Arqueologia', 'Antropologia'] }
};
const pontosOcup = (o, a) => { const f = OCU[o].f; let t = 0; for (let i = 0; i < f.length; i += 2) t += a[f[i]] * f[i + 1]; return t; };

const ARMAS = {
  'Punhos': { per: 'Lutar', dano: '1D3+BD' },
  'Faca': { per: 'Lutar', dano: '1D4+BD', fura: 1, preco: 2 },
  'Bengala pesada': { per: 'Lutar', dano: '1D6+BD', preco: 4 },
  'Machadinha': { per: 'Lutar', dano: '1D6+1+BD', fura: 1, preco: 3 },
  'Revólver .32': { per: 'Pistolas', dano: '1D8', cap: 6, def: 100, fura: 1, fogo: 1, preco: 15 },
  'Revólver .38': { per: 'Pistolas', dano: '1D10', cap: 6, def: 100, fura: 1, fogo: 1, preco: 25 },
  'Espingarda': { per: 'Armas longas', dano: '2D6', cap: 2, def: 100, fogo: 1, preco: 40 },
  'Rifle .30': { per: 'Armas longas', dano: '2D6+4', cap: 5, def: 100, fura: 1, fogo: 1, preco: 50 }
};
const item = (nome, qtd = 1, tipo = 'objeto', desc = '') => ({ nome, qtd, tipo, desc });
const arma = nome => ({ nome, qtd: 1, tipo: 'arma', desc: 'Dano ' + ARMAS[nome].dano.replace('+BD', ' + bônus de dano'), mun: ARMAS[nome].cap || 0 });
const LOJA = [
  ['Atadura', 1, 'cura', 'Um uso de Primeiros socorros. Depois de usada, acaba.'],
  ['Estojo médico', 12, 'medicina', 'Um uso de Medicina. Depois de usado, acaba.'],
  ['Pilha de lanterna', 1, 'objeto', 'Recarrega uma lanterna elétrica.'],
  ['Lanterna elétrica', 5, 'luz', 'Ilumina 6 cenas no escuro.'],
  ['Caixa de fósforos', 1, 'consumivel', 'Uma caixa. Acaba com o uso.'],
  ['Balas .32', 2, 'municao', 'Seis balas para o revólver .32.'],
  ['Balas .38', 2, 'municao', 'Seis balas para o revólver .38.'],
  ['Cartuchos', 2, 'municao', 'Dois cartuchos para a espingarda.'],
  ['Balas .30', 3, 'municao', 'Cinco balas para o rifle .30.'],
  ['Corda (15 m)', 3, 'objeto', 'Corda de sisal grosso.'],
  ['Pé de cabra', 3, 'objeto', 'Abre caixotes e portas emperradas.'],
  ['Caderno e lápis', 1, 'objeto', 'Para copiar inscrições e anotar depoimentos.'],
  ['Chapa fotográfica', 2, 'consumivel', 'Uma fotografia. Acaba com o uso.'],
  ['Garrafa de conhaque', 3, 'consumivel', 'Uma garrafa. Acaba com o uso.']
];
const MUNICAO = { 'Balas .32': ['Revólver .32', 6], 'Balas .38': ['Revólver .38', 6], 'Cartuchos': ['Espingarda', 2], 'Balas .30': ['Rifle .30', 5] };

// Bônus de dano e corpo, a partir de FOR + TAM
function corpo(a) {
  const s = a.FOR + a.TAM;
  return s < 65 ? ['-2', -2] : s < 85 ? ['-1', -1] : s < 125 ? ['0', 0] : s < 165 ? ['1D4', 1] : s < 205 ? ['1D6', 2] : ['2D6', 3];
}
function movimento(a, idade) {
  let m = a.FOR < a.TAM && a.DES < a.TAM ? 7 : a.FOR > a.TAM && a.DES > a.TAM ? 9 : 8;
  if (idade >= 40) m -= Math.floor(idade / 10) - 3;
  return Math.max(1, m);
}
function rolarAtributos() {
  const a = {};
  for (const k of ['FOR', 'CON', 'DES', 'APA', 'POD']) a[k] = rolar('3D6') * 5;
  for (const k of ['TAM', 'INT', 'EDU']) a[k] = (rolar('2D6') + 6) * 5;
  return a;
}
// Ajustes de idade: devolve novos atributos e o que mudou
function ajustarIdade(a, idade) {
  a = { ...a }; const notas = [];
  const edu = n => { for (let i = 0; i < n; i++) if (D(100) > a.EDU) { const g = Math.min(D(10), 99 - a.EDU); a.EDU += g; notas.push('EDU +' + g); } };
  const tirar = (t, ks) => { let r = t, i = 0; while (r > 0 && i < 300) { const k = ks[i++ % ks.length]; if (a[k] > 5) { a[k] -= 5; r -= 5; } } notas.push('−' + t + ' entre ' + ks.join(', ')); };
  if (idade < 20) { a.EDU -= 5; tirar(5, ['FOR', 'TAM']); }
  else if (idade < 40) edu(1);
  else { const d = Math.min(5, Math.floor(idade / 10) - 3); edu(Math.min(4, d + 1)); tirar([0, 5, 10, 20, 40, 80][d], ['FOR', 'DES', 'CON']); a.APA = Math.max(5, a.APA - 5 * d); notas.push('APA −' + 5 * d); }
  return [a, notas];
}

function criar({ id, nome, ocup, idade, a, per, itens, hist, rosto, sorte }) {
  const pericias = {};
  for (const k in PER) pericias[k] = Math.max(base(k, a), per[k] ?? 0);
  const [bd, build] = corpo(a), pv = Math.floor((a.CON + a.TAM) / 10), cr = pericias['Nível de crédito'];
  return {
    id, nome, ocup, idade, a: { ...a }, per: pericias, marcas: {}, itens, hist, rosto,
    pv, pvMax: pv, pm: Math.floor(a.POD / 5), pmMax: Math.floor(a.POD / 5), san: a.POD, sanDia: a.POD, sorte: sorte ?? rolar('3D6') * 5,
    bd, build, mov: movimento(a, idade), din: cr < 1 ? 1 : cr < 10 ? cr : cr < 50 ? cr * 2 : cr * 5,
    grave: false, incons: false, morrendo: false, morto: false, socorro: true, medico: true, louco: null, indef: false, medo: '', feiticos: [], casos: 0, xp: 0
  };
}
const sanMax = p => 99 - p.per['Mitos'];
const val = (p, k) => Number(valor(p, k)) || 0;
const valor = (p, k) => k === 'Sorte' ? p.sorte : k === 'Sanidade' ? p.san : ATR[k] ? p.a[k] : PER[k] !== undefined ? p.per[k] : k === 'Ideia' ? p.a.INT : k === 'Conhecimento' ? p.a.EDU : 25;

// ---------- Rolagem percentual ----------
// nível: 0 desastre, 1 falha, 2 regular, 3 difícil, 4 extremo, 5 crítico
const NIV = ['Desastre', 'Falha', 'Sucesso regular', 'Sucesso difícil', 'Sucesso extremo', 'Sucesso crítico'];
const EXIGE = { regular: 2, dificil: 3, extremo: 4 };
const NOMEDIF = { regular: 'regular', dificil: 'difícil (metade)', extremo: 'extrema (um quinto)' };
const alvo = (v, dif) => dif === 'extremo' ? Math.floor(v / 5) : dif === 'dificil' ? Math.floor(v / 2) : v;
function nivel(r, v, dif = 'regular') {
  if (r === 1) return 5;
  if (r === 100 || (r >= 96 && alvo(v, dif) < 50)) return 0;
  return r <= Math.floor(v / 5) ? 4 : r <= Math.floor(v / 2) ? 3 : r <= v ? 2 : 1;
}
// bonus > 0: dados de bônus; bonus < 0: dados de penalidade
function d100(bonus = 0) {
  const u = D(10) % 10, dz = [D(10) % 10];
  bonus = Math.max(-2, Math.min(2, bonus | 0));
  for (let i = 0; i < Math.abs(bonus); i++) dz.push(D(10) % 10);
  const t = dz.map(d => d * 10 + u || 100);
  return { r: bonus > 0 ? Math.min(...t) : bonus < 0 ? Math.max(...t) : t[0], dz, u };
}
function testar(v, dif = 'regular', bonus = 0) {
  const x = d100(bonus), n = nivel(x.r, v, dif);
  return { r: x.r, todos: x.dz.map(d => d * 10 + x.u || 100), v, dif, bonus, n, ok: n >= EXIGE[dif] };
}

// ---------- Dano e cura ----------
function ferir(p, n) {
  const notas = []; n = Math.max(0, n | 0);
  if (!n) return notas;
  p.pv = Math.max(0, p.pv - n); p.socorro = true; p.medico = true;
  notas.push(`${p.nome} perde ${n} PV (${p.pv}/${p.pvMax}).`);
  if (n >= p.pvMax) { p.morto = true; notas.push(`O golpe foi maior que toda a vida do corpo. ${p.nome} morreu.`); return notas; }
  if (n >= p.pvMax / 2) {
    p.grave = true; notas.push('Ferimento grave.');
    if (p.pv > 0) { const t = testar(p.a.CON); notas.push(`Teste de CON: ${t.r} contra ${p.a.CON}.`); if (!t.ok) { p.incons = true; notas.push(`${p.nome} desmaia.`); } }
  }
  if (p.pv === 0) { p.incons = true; if (p.grave) { p.morrendo = true; notas.push(`${p.nome} está morrendo. Só Primeiros socorros estabiliza.`); } else notas.push(`${p.nome} fica inconsciente.`); }
  return notas;
}
function curar(p, n) { const a = p.pv; p.pv = Math.min(p.pvMax, p.pv + n); if (p.pv > 0 && !p.grave) p.incons = false; return p.pv - a; }

// ---------- Sanidade ----------
const SURTO = [
  ['Amnésia', 'não se lembra de nada desde o último lugar seguro'],
  ['Corpo que falha', 'fica sem enxergar, sem ouvir ou sem mover as pernas, sem causa física'],
  ['Fúria', 'ataca o que estiver mais perto, aliado ou não'],
  ['Suspeita', 'acredita que todos ao redor fazem parte de um plano'],
  ['Pessoa trocada', 'confunde alguém presente com uma pessoa importante do passado'],
  ['Desmaio', 'perde os sentidos'],
  ['Fuga', 'corre para o mais longe possível, sem olhar o caminho'],
  ['Choro ou riso', 'não consegue parar de chorar, rir ou gritar'],
  ['Medo novo', 'ganha um medo ligado ao que acabou de ver'],
  ['Mania nova', 'ganha uma repetição que precisa cumprir para se acalmar']
];
function perderSan(p, n) {
  const notas = []; n = Math.max(0, Math.min(p.san, n | 0));
  p.san -= n; notas.push(`${p.nome} perde ${n} de Sanidade (${p.san}).`);
  if (p.san <= 0) { p.morto = true; p.louco = { nome: 'Loucura permanente', efeito: 'não voltará a investigar' }; notas.push(`A mente de ${p.nome} se foi para sempre.`); return notas; }
  if (n >= 5) {
    const t = testar(p.a.INT); notas.push(`Teste de INT para compreender: ${t.r} contra ${p.a.INT}.`);
    if (t.ok) surtar(p, notas); else notas.push('A mente recusa o que viu. Não há surto.');
  }
  if (p.sanDia - p.san >= Math.max(1, Math.floor(p.sanDia / 5)) && !p.indef && n) { p.indef = true; notas.push('Perdeu um quinto da Sanidade no mesmo dia: insanidade por tempo indeterminado.'); if (!p.louco) surtar(p, notas); }
  return notas;
}
function surtar(p, notas) {
  const s = SURTO[D(10) - 1]; p.louco = { nome: s[0], efeito: s[1], turnos: D(10) };
  notas.push(`Surto: ${s[0]}. ${p.nome} ${s[1]} por ${p.louco.turnos} rodadas.`);
  if (s[0] === 'Medo novo' || s[0] === 'Mania nova') p.medo = s[0];
}

// ---------- Evolução entre casos ----------
function evoluir(p) {
  const l = [];
  for (const k of Object.keys(p.marcas)) {
    const r = D(100), v = p.per[k];
    if (r > v || r > 95) { const g = D(10); p.per[k] = Math.min(99, v + g); l.push([k, r, v, g]); if (v < 90 && p.per[k] >= 90) { const s = rolar('2D6'); p.san = Math.min(sanMax(p), p.san + s); l.push(['Sanidade por dominar ' + k, '', '', s]); } }
    else l.push([k, r, v, 0]);
  }
  p.marcas = {};
  const r = D(100); if (r > p.sorte) { const g = rolar('1D10'); p.sorte = Math.min(99, p.sorte + g); l.push(['Sorte', r, p.sorte - g, g]); } else l.push(['Sorte', r, p.sorte, 0]);
  p.casos++; p.indef = false; p.louco = null;
  return l;
}

// ---------- Investigadores prontos ----------
const PRONTOS = [
  { nome: 'Celeste Amaral', ocup: 'Jornalista', idade: 29, rosto: { h: 0, c: 0 }, a: { FOR: 45, CON: 55, TAM: 50, DES: 65, APA: 60, INT: 80, POD: 60, EDU: 75 }, per: { 'Arte e ofício': 45, 'História': 40, 'Pesquisa': 65, 'Lábia': 60, 'Psicologia': 55, 'Encontrar': 65, 'Furtividade': 45, 'Nível de crédito': 20, 'Ocultismo': 25, 'Escutar': 45 }, itens: [['Caderno e lápis', 1], ['Chapa fotográfica', 3, 'consumivel'], ['Lanterna elétrica', 1, 'luz'], ['Atadura', 1, 'cura']], hist: 'Escreve sobre desaparecimentos que os jornais grandes recusam. Guarda uma carta sem remetente que descrevia a casa dela por dentro.' },
  { nome: 'Dr. Anselmo Prado', ocup: 'Médica(o)', idade: 47, rosto: { h: 1, c: 1 }, a: { FOR: 50, CON: 50, TAM: 65, DES: 50, APA: 45, INT: 75, POD: 55, EDU: 85 }, per: { 'Primeiros socorros': 70, 'Medicina': 65, 'Ciência': 45, 'Línguas antigas': 35, 'Psicologia': 45, 'Persuasão': 45, 'Pesquisa': 45, 'Nível de crédito': 50, 'Psicanálise': 20, 'Condução': 40 }, itens: [['Atadura', 3, 'cura'], ['Estojo médico', 1, 'medicina'], ['Bengala pesada', 1, 'arma'], ['Garrafa de conhaque', 1, 'consumivel']], hist: 'Assinou o atestado de óbito de um homem que voltou a respirar no terceiro dia. Não contou a ninguém.' },
  { nome: 'Rosa Quitéria', ocup: 'Estivador(a)', idade: 34, rosto: { h: 2, c: 2 }, a: { FOR: 80, CON: 75, TAM: 65, DES: 55, APA: 45, INT: 60, POD: 50, EDU: 50 }, per: { 'Lutar': 65, 'Escalar': 50, 'Mecânica': 45, 'Maquinário': 35, 'Arremessar': 40, 'Natação': 50, 'Intimidação': 50, 'Nível de crédito': 10, 'Escutar': 45, 'Navegação': 35 }, itens: [['Pé de cabra', 1], ['Faca', 1, 'arma'], ['Corda (15 m)', 1], ['Atadura', 1, 'cura']], hist: 'Descarregou, certa noite, caixotes que respiravam. No dia seguinte o navio não constava em registro algum.' },
  { nome: 'Teodoro Vaz', ocup: 'Detetive particular', idade: 41, rosto: { h: 1, c: 3 }, a: { FOR: 60, CON: 60, TAM: 65, DES: 65, APA: 50, INT: 65, POD: 50, EDU: 65 }, per: { 'Pistolas': 55, 'Disfarce': 35, 'Direito': 35, 'Pesquisa': 40, 'Lábia': 50, 'Psicologia': 50, 'Encontrar': 60, 'Chaveiro': 41, 'Lutar': 45, 'Nível de crédito': 15, 'Furtividade': 40 }, itens: [['Revólver .38', 1, 'arma'], ['Balas .38', 1, 'municao'], ['Lanterna elétrica', 1, 'luz'], ['Caixa de fósforos', 1, 'consumivel']], hist: 'Aceitou procurar uma pessoa e a encontrou em três cidades diferentes no mesmo dia.' },
  { nome: 'Irene Salvaterra', ocup: 'Professor(a)', idade: 52, rosto: { h: 3, c: 1 }, a: { FOR: 35, CON: 50, TAM: 50, DES: 45, APA: 50, INT: 85, POD: 70, EDU: 90 }, per: { 'Pesquisa': 75, 'Línguas antigas': 65, 'História': 65, 'Arqueologia': 50, 'Antropologia': 45, 'Ocultismo': 45, 'Psicologia': 40, 'Encontrar': 45, 'Nível de crédito': 40, 'Persuasão': 40 }, itens: [['Caderno e lápis', 1], ['Lupa', 1], ['Caixa de fósforos', 1, 'consumivel'], ['Revólver .32', 1, 'arma'], ['Atadura', 1, 'cura']], hist: 'Traduziu uma tabuleta que terminava com o nome dela. A tabuleta tinha quatro mil anos.' },
  { nome: 'Bento Arari', ocup: 'Mateira(o)', idade: 38, rosto: { h: 2, c: 0 }, a: { FOR: 65, CON: 70, TAM: 60, DES: 70, APA: 50, INT: 65, POD: 60, EDU: 50 }, per: { 'Armas longas': 60, 'Rastrear': 55, 'Mundo natural': 55, 'Sobrevivência': 50, 'Navegação': 45, 'Furtividade': 50, 'Escalar': 50, 'Escutar': 50, 'Nível de crédito': 10, 'Encontrar': 50 }, itens: [['Espingarda', 1, 'arma'], ['Cartuchos', 2, 'municao'], ['Faca', 1, 'arma'], ['Corda (15 m)', 1], ['Atadura', 1, 'cura']], hist: 'Conhece uma clareira onde nenhum bicho entra. Já dormiu nela, e acordou longe.' }
];
function montarItem(n, q = 1, t = 'objeto') {
  if (ARMAS[n]) return arma(n);
  const l = LOJA.find(x => x[0] === n), i = item(n, q, l ? l[2] : t, l ? l[3] : '');
  if (n === 'Lanterna elétrica') i.carga = 6;
  return i;
}
const doPronto = (x, id) => criar({ ...x, id, sorte: undefined, itens: x.itens.map(i => montarItem(...i)) });

if (typeof module !== 'undefined') module.exports = { D, rolar, maximo, ATR, PER, OCU, ARMAS, LOJA, NIV, testar, criar, doPronto, PRONTOS, ferir, perderSan, evoluir };
