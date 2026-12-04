# RAAS Airsoft Team — site

Site do RAAS Airsoft Team (Vale do Paraíba, SP), reconstruído a partir do manual de
boas-vindas em PPTX. É o projeto próprio do time, feito para publicar no GitHub e no
Vercel com um link público simples (ex.: `raas-airsoft-team.vercel.app`).

## O que o site tem

- **Tela inicial preta**: logo do RAAS girando em 3D como moeda, raios caindo ao fundo,
  só **Entrar** e **Cadastrar**.
- **Primeiro acesso (ADMs)**: seção abaixo do login com **somente os 7 nomes
  pré-cadastrados**. Quem escolhe o nome cria usuário e senha próprios e entra direto.
  Quando os 7 entrarem, a seção some sozinha.
- **Cadastro de operador**: cada um se cadastra sozinho; nasce **pendente**, gera aviso
  aos ADMs e só vira membro após aprovação no painel (enquanto isso, vê só
  “Cadastro em análise”).
- **Painel ADM**: mensalidade (R$ 20,00), vencimento, ADM do financeiro (Aleixo),
  telefones dos ADMs, quem é ADM, aprovar cadastros, gerenciar contas (redefinir senha
  de outro, desativar, trocar a própria senha).
- **Carteirinha de operador** com classe e validade — baixa em PNG ou imprime.
- **Níveis e XP** (ADMs lançam XP com motivo), **ranking mensal e anual**; o 1º do
  ranking anual do ano anterior aparece coroado como **Rei do RAAS**.
- **Próximos jogos** com confirmação de presença, lista pública e votação de **MVP**
  por jogo.
- **Painel do operador** e **perfis públicos**.
- **Armas**: cada operador cadastra as suas; o cadastro avisa todos os ADMs (aba Avisos
  e cronagem, com fila de cronagem); qualquer ADM lança a medição (FPS, joules, data,
  quem mediu); visível no painel do dono e no perfil público.
- **Recuperação de senha**: “Esqueci minha senha” (pede e o ADM redefine no painel) e
  troca da própria senha.
- **PWA instalável** (manifest, ícones do logo, service worker, meta tags iOS) e layout
  responsivo. No iPhone não existe APK: lá instala pelo Safari em
  “Adicionar à Tela de Início” — está explicado na tela inicial.
- **Conteúdo do manual**: boas-vindas, valores, integração, infrações, financeiro,
  loadout multicam, ranger, equipamentos e obrigações.

## Stack

- Next.js 14 (App Router, TypeScript) — deploy no Vercel.
- Postgres (Vercel Postgres, Neon ou Postgres local) via `pg`.
- Autenticação própria: senha com bcrypt + sessão em cookie httpOnly.
- O app cria as tabelas e o seed sozinho no primeiro acesso (`lib/db.ts` /
  `lib/seed.ts`); o script `scripts/setup-db.mjs` faz o mesmo manualmente.

## Dados iniciais (seed)

7 ADMs pré-cadastrados, contas começando **não reivindicadas** (primeiro acesso):
Gilberto, Helmer, Ewerton, Rodrigo, Aleixo (Financeiro), Matheus e João — com os
telefones e o botão de WhatsApp na página do manual. Mensalidade R$ 20,00, vencimento
até o último dia do mês, financeiro com o Aleixo. Nenhum operador inventado.

## Rodar localmente

```bash
cp .env.example .env        # ajuste a DATABASE_URL
npm install
npm run db:setup            # cria tabelas + seed (precisa do Postgres)
npm run dev                 # http://localhost:3000
```

Postgres local (Ubuntu): `sudo apt install postgresql`, crie o usuário/banco
`raas` e use `DATABASE_URL=postgres://raas:raas_dev@localhost:5432/raas`.

## Publicar

Veja o passo a passo em [DEPLOY.md](./DEPLOY.md).
