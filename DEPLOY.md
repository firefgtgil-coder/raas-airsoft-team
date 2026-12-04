# Publicar o site do RAAS no GitHub e no Vercel

O código está pronto em `~/workspace/raas-site/` (repositório git local, sem remote).
Para o link público existir, faltam **duas conexões de conta** — nenhum passo abaixo
pode ser feito sem elas.

## Passo 1 — Conectar o GitHub (obrigatório para o push)

1. Abrir: **https://agent.meta.ai/connectors/connect/github**
2. Autorizar o Muse com a conta do GitHub do Gilberto.
3. Na instalação do app, escolher o repositório (criar um novo chamado
   `raas-airsoft-team`, ou autorizar um existente).

## Passo 2 — Conectar o Vercel (obrigatório para o deploy)

1. Abrir: **https://agent.meta.ai/connectors/connect/vercel**
2. Autorizar com a mesma conta (o Vercel entra com o login do GitHub).

## Passo 3 — Criar o repositório e enviar o código

Com o GitHub conectado, no terminal:

```bash
cd ~/workspace/raas-site
gh repo create raas-airsoft-team --public --source=. --remote=origin --push
# ou, se o repo já existir no GitHub:
# git remote add origin https://github.com/<usuario>/raas-airsoft-team.git
# git push -u origin main
```

## Passo 4 — Criar o banco de dados

No painel do Vercel, no projeto importado:

1. **Storage → Create → Postgres** (Vercel Postgres) — ou crie um banco gratuito no
   [Neon](https://neon.tech) e copie a connection string.
2. Na aba **Settings → Environment Variables** do projeto, crie:
   - `DATABASE_URL` = a connection string do Postgres (com `?sslmode=require` se o
     provedor exigir).

Depois aplique o esquema e o seed (de qualquer máquina com Node):

```bash
cd ~/workspace/raas-site
DATABASE_URL="<connection string remota>" npm run db:setup
```

> O app também cria as tabelas e o seed sozinho no primeiro acesso (funções
> `ensureSchema`/`ensureSeed`), então este passo é recomendado, mas não bloqueia o
> deploy.

## Passo 5 — Deploy

- No Vercel: **Add New → Project → Import** o repositório `raas-airsoft-team` →
  **Deploy**. Não precisa mudar nada (o projeto já é Next.js).
- O link fica algo como **https://raas-airsoft-team.vercel.app** (o Vercel mostra o
  endereço exato; dá para trocar o subdomínio depois em Settings → Domains).

## Passo 6 — Conferir

1. Abrir o link no celular e no computador: tem que aparecer a tela preta com o logo
   girando em 3D, os raios e os botões Entrar / Cadastrar.
2. Primeiro acesso: escolher um nome de ADM, criar usuário e senha e entrar — tem
   que cair direto no painel ADM.
3. Cadastrar um operador de teste: tem que aparecer “Cadastro em análise” e o aviso
   no painel ADM.

## Depois da aprovação dos ADMs

O site vai primeiro para os 7 ADMs aprovarem. Só depois da aprovação deles o link
vai para os operadores. O primeiro acesso some sozinho quando os 7 ADMs criarem as
senhas.
