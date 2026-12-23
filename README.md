# Vigília do Breu

Jogo original de investigação e horror cósmico, com narrador de IA, cadastro e campanhas para até quatro pessoas online. Usa mecânicas de d100. Não é produto oficial de nenhuma editora.

## Pastas

- `public/`: a tela do jogo (HTML, CSS e JavaScript, sem etapa de build).
- `api/conta.js`: cadastro, entrada, saída e troca de senha.
- `api/personagens.js`: investigadores de cada pessoa.
- `api/mesas.js`: campanhas compartilhadas, convites e controle de quem age.
- `api/narrar.js`: narrador. A chave da API fica só aqui, no servidor.
- `lib/`: banco de dados e sessões. As tabelas são criadas sozinhas na primeira visita.

## Como colocar no ar

1. Suba esta pasta para um repositório novo no GitHub.
2. Na Vercel, crie um projeto a partir desse repositório. Framework: **Other**.
3. Em **Storage**, conecte um banco **Neon** novo ao projeto. Ele cria a variável `DATABASE_URL`.
4. Em **Settings > Environment Variables**, crie `GEMINI_API_KEY` e `CODIGO_CADASTRO`.
5. Faça um novo deploy, para o projeto ler as variáveis.

## Variáveis

| Nome | Obrigatória | O que faz |
| --- | --- | --- |
| `DATABASE_URL` | sim | Endereço do banco. Criada pelo Neon. |
| `GEMINI_API_KEY` | sim | Chave gratuita do Google AI Studio. Crie num projeto sem cobrança ativada. |
| `CODIGO_CADASTRO` | recomendada | Palavra pedida no cadastro. Sem ela, o cadastro fica aberto para qualquer pessoa. |
| `MODELO` | não | Modelo do Gemini a tentar primeiro. Vazio usa a ordem de `api/narrar.js`. |
| `LIMITE_POR_PESSOA` | não | Narrações por pessoa por dia. Padrão: 200. |
| `LIMITE_TOTAL` | não | Narrações por dia no site inteiro. Padrão: 450. |

Não coloque chaves no código nem no GitHub.

## Como o jogo online funciona

- Quem cria a campanha envia um link de convite. O código pode ser trocado.
- Cada tela pergunta ao servidor a cada 2 segundos se algo mudou.
- Cada gravação informa em qual versão se baseou. Se outra pessoa gravou antes, a gravação é recusada e a tela se atualiza.
- Enquanto o narrador escreve, a campanha fica reservada para quem agiu.
