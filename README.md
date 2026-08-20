# Reinas ID

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-20232a?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169e1?logo=postgresql&logoColor=white)
![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-migrations-c5f74f)
![Docker](https://img.shields.io/badge/Docker-ready-2496ed?logo=docker&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-E2E-2ead33?logo=playwright&logoColor=white)

Serviço de identidade dos produtos Reinas. Guarda usuários e sessões, envia o
código de acesso por email e autoriza aplicações a abrir sessão em nome do
usuário. É o único projeto que lida com credenciais.

A interface vem do design system
[`@reinas/ui`](https://github.com/reinasdev/reinas-ui), instalado como
dependência Git. O primeiro consumidor é o
[`reinas-poker`](https://github.com/reinasdev/reinas-poker).

## Quick start

```bash
npm install
cp .env.example .env

make infra          # Postgres em :5433 e Mailpit em :8025
npm run db:migrate
npm run dev         # http://localhost:3001
```

Os códigos de acesso chegam no Mailpit, em http://localhost:8025.
Para rodar tudo em container, use `make up`.

## Fluxo de autorização

```
aplicação                       reinas-id
    │
    │  GET /authorize?client_id&redirect_uri&state
    ├───────────────────────────────▶  valida a aplicação
    │                                  sem sessão  → /login
    │                                  sem nome    → /perfil
    │                                  pronto      → emite código
    │  302 redirect_uri?code=…&state=…
    │◀───────────────────────────────
    │
    │  POST /api/oauth/token {code, client_id, client_secret, redirect_uri}
    ├───────────────────────────────▶  consome o código (uso único)
    │  {token, expires_at, user}
    │◀───────────────────────────────
    │
    │  POST /api/sessions/introspect {token, …}   ← a cada validação
    │  POST /api/sessions/revoke     {token, …}   ← ao sair
    │  PATCH /api/users/me           {token, name, …}
```

O `/authorize` é ponto de entrada **e** de retomada: cada tela do login volta
para ele, e ele decide qual é a etapa que falta.

## Telas

| Rota         | O que faz                                                  |
| ------------ | ---------------------------------------------------------- |
| `/login`     | Pede o email e dispara o código                             |
| `/verify`    | Recebe o código de seis dígitos                             |
| `/perfil`    | Primeiro acesso: define o nome exibido                      |
| `/conta`     | Nome, email, troca de nome e aplicações conectadas          |
| `/authorize` | Orquestra o fluxo e emite o código de autorização           |
| `/logout`    | Encerra a sessão e devolve o navegador à aplicação          |

## API

| Rota                        | Método | Autenticação                   |
| --------------------------- | ------ | ------------------------------ |
| `/api/auth/request`         | POST   | mesma origem                   |
| `/api/auth/verify`          | POST   | mesma origem                   |
| `/api/auth/profile`         | POST   | mesma origem + sessão          |
| `/api/auth/logout`          | POST   | mesma origem                   |
| `/api/oauth/token`          | POST   | `client_id` + `secret`         |
| `/api/sessions/introspect`  | POST   | `client_id` + `secret`         |
| `/api/sessions/revoke`      | POST   | `client_id` + `secret`         |
| `/api/users/me`             | PATCH  | `client_id` + `secret` + token |
| `/api/health`               | GET    | pública                        |

## Cadastrar uma aplicação

Aplicações vivem em `REINAS_ID_CLIENTS`, um JSON em uma linha:

```env
REINAS_ID_CLIENTS=[{"id":"reinas-poker","name":"Planning Poker","secret":"<32+ caracteres>","redirectUris":["http://localhost:3000/auth/callback"]}]
```

O `redirect_uri` é comparado **exatamente**. Para o logout, aceita-se qualquer
caminho cuja origem seja a de um `redirectUris` cadastrado.

## Banco

Quatro tabelas, em `reinas_id` (porta 5433 no ambiente local):

| Tabela        | Guarda                                                   |
| ------------- | -------------------------------------------------------- |
| `users`       | id, email (único por `lower`), nome                       |
| `magic_codes` | hash do código, tentativas, expiração e consumo           |
| `sessions`    | hash do token, aplicação de origem e expiração            |
| `auth_codes`  | hash do código de autorização, uso único, dois minutos    |

Nada é guardado em claro: código e token existem só como HMAC.

## Testes

```bash
npm test                    # unitários
RUN_DB_TESTS=1 npm test     # + integração com PostgreSQL
npm run test:e2e            # Playwright; grava prints
```

Os prints ficam em `test-results/screenshots/<viewport>/`.

## Documentação

- [Desenvolvimento local](./DEVELOPMENT.md)
- [Deploy e migrations](./DEPLOYMENT.md)
- [Política de segurança](./SECURITY.md)

## Licença

Projeto privado.
