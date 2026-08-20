# Desenvolvimento

Guia técnico para rodar, testar e validar o Reinas ID localmente.

## Pré-requisitos

- Node.js 22+.
- Docker Desktop com Docker Compose, para PostgreSQL e Mailpit.
- Git — o `@reinas/ui` é instalado clonando o repositório do design system.

## Ambiente local

```bash
npm install
cp .env.example .env

make infra          # Postgres em :5433, Mailpit em :8025
npm run db:migrate
npm run dev         # http://localhost:3001
```

| Endereço                | Serviço                        |
| ----------------------- | ------------------------------ |
| http://localhost:3001   | Reinas ID                      |
| http://localhost:8025   | Mailpit — lê os códigos enviados |
| localhost:5433          | PostgreSQL (`reinas_id`)        |

`make up` sobe tudo em container. Nenhum comando de aplicação altera o schema:
migrations são sempre um passo explícito.

## Comandos

| Comando               | Finalidade                                                       |
| --------------------- | ---------------------------------------------------------------- |
| `make up`             | Sobe infra, migra e inicia a aplicação em containers              |
| `make infra`          | Sobe apenas PostgreSQL e Mailpit                                  |
| `make migrate`        | Aplica as migrations versionadas                                  |
| `make generate`       | Gera migration Drizzle após mudança de schema                     |
| `make validate`       | Valida migrations em banco vazio e no upgrade da versão anterior  |
| `make studio`         | Abre o Drizzle Studio                                             |
| `make logs`           | Acompanha os logs dos containers                                  |
| `make down` / `reset` | Para os containers / remove também o volume                       |
| `make test`           | Vitest                                                            |
| `make test-e2e`       | Playwright                                                        |

## Design system

Os componentes vêm de `@reinas/ui`, instalado direto do GitHub:

```jsonc
"dependencies": { "@reinas/ui": "github:reinasdev/reinas-ui#main" }
```

Para atualizar depois de uma mudança lá:

```bash
npm update @reinas/ui
```

Para iterar nos dois ao mesmo tempo, aponte para a pasta local e reverta antes
de commitar:

```bash
npm install ../reinas-ui
```

O Tailwind precisa enxergar as classes usadas dentro do pacote — daí o `@source`
explícito em `src/app/globals.css`, já que `node_modules` é ignorado por padrão.

## Aplicações clientes

Toda aplicação que usa o Reinas ID precisa estar em `REINAS_ID_CLIENTS`:

```env
REINAS_ID_CLIENTS=[{"id":"reinas-poker","name":"Planning Poker","secret":"development-client-secret-change-me","redirectUris":["http://localhost:3000/auth/callback"]}]
```

O mesmo segredo precisa estar no `.env` da aplicação cliente. O `redirect_uri` é
comparado exatamente — sem barra sobrando, sem curinga.

## SMTP local

Por padrão o envio vai para o Mailpit:

```env
SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_SECURE=false
SMTP_FROM=Reinas ID <no-reply@reinas-id.local>
```

Dentro do container, o `docker-compose.yml` sobrescreve `SMTP_HOST` para
`mailpit`. Para provedores autenticados, defina `SMTP_USER` e `SMTP_PASSWORD`;
use `SMTP_SECURE=true` para TLS implícito (porta 465) e `false` para STARTTLS
(porta 587).

## Migrations

Mudanças de schema sempre passam pelo Drizzle Kit:

1. Altere `src/infrastructure/db/schema.ts`.
2. Rode `make generate`.
3. Renomeie o arquivo gerado para algo legível e ajuste o `tag` em
   `drizzle/meta/_journal.json`.
4. Revise o SQL.
5. Commit schema, SQL e `drizzle/meta/` juntos.
6. Rode `make migrate`.

`npm run db:validate` recria dois bancos descartáveis e confere que as migrations
funcionam tanto do zero quanto a partir da versão anterior, inclusive o número de
tabelas esperado. Não edite migrations já integradas; crie uma corretiva.
`drizzle-kit push` não é usado em lugar nenhum, e há teste garantindo isso.

## Testes

Sem PostgreSQL (os testes de banco são pulados):

```bash
npm test
```

Com PostgreSQL:

```bash
make infra
npm run db:migrate
RUN_DB_TESTS=1 npm test
```

End-to-end com Playwright — sobe o servidor sozinho, mas precisa de Postgres e
Mailpit de pé:

```bash
npx playwright install chromium
make infra
npm run db:migrate
npm run test:e2e
```

Os prints ficam em `test-results/screenshots/<viewport>/`. O rate limit de
códigos é afrouxado apenas no servidor de teste, já que todas as requisições
saem do mesmo IP.

## Notas de implementação

- **Cookies.** O Next não permite gravar cookie durante o render de uma página.
  Por isso `/logout` é Route Handler, não página.
- **Hidratação nos testes.** O Playwright espera o elemento, não o React. Os
  specs usam `waitForHydration` antes de clicar em formulários; sem isso o
  clique cai num formulário ainda estático e some.
- **Códigos.** Nada é guardado em claro: código mágico, token de sessão e código
  de autorização existem apenas como HMAC derivado de `AUTH_HASH_SECRET`.
