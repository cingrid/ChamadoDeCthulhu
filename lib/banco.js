// Acesso ao Postgres (Neon). As tabelas são criadas sozinhas na primeira chamada.
const TABELAS = [
  `create table if not exists usuarios (id uuid primary key default gen_random_uuid(), usuario text unique not null, nome text not null, senha text not null, recuperacao text not null, criado timestamptz not null default now())`,
  `create table if not exists sessoes (token text primary key, usuario_id uuid not null references usuarios(id) on delete cascade, expira timestamptz not null)`,
  `create table if not exists tentativas (chave text not null, janela bigint not null, n int not null default 1, primary key (chave, janela))`,
  `create table if not exists personagens (usuario_id uuid not null references usuarios(id) on delete cascade, id text not null, dados jsonb not null, atualizado timestamptz not null default now(), primary key (usuario_id, id))`,
  `create table if not exists mesas (id text primary key, dono uuid not null references usuarios(id) on delete cascade, codigo text unique not null, dados jsonb not null, versao int not null default 1, atualizado timestamptz not null default now(), ocupado_por text, ocupado_ate timestamptz)`,
  `create table if not exists membros (mesa_id text not null references mesas(id) on delete cascade, usuario_id uuid not null references usuarios(id) on delete cascade, visto timestamptz not null default now(), primary key (mesa_id, usuario_id))`,
  `create table if not exists historico (mesa_id text not null references mesas(id) on delete cascade, n int not null, dados jsonb not null, primary key (mesa_id, n))`,
  `create table if not exists uso (quem text not null, dia date not null, n int not null default 0, primary key (quem, dia))`
];
let consulta, prontas;
function conexao() {
  if (globalThis.__sqlTeste) return globalThis.__sqlTeste;
  if (!consulta) {
    if (!process.env.DATABASE_URL) throw Object.assign(new Error('Falta a variável DATABASE_URL.'), { status: 503 });
    const sql = require('@neondatabase/serverless').neon(process.env.DATABASE_URL);
    consulta = (texto, valores = []) => sql.query(texto, valores);
  }
  return consulta;
}
async function criarTabelas() { const q = conexao(); for (const t of TABELAS) await q(t); }
// Os valores vão sempre separados do texto ($1, $2...): isso impede injeção de SQL.
async function q(texto, valores) {
  prontas ??= criarTabelas().catch(() => new Promise(r => setTimeout(r, 400)).then(criarTabelas)).catch(e => { prontas = null; throw e; });
  await prontas;
  return conexao()(texto, valores);
}
module.exports = { q };
