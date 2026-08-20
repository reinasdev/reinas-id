# Deploy

Guia para publicar o Reinas ID com PostgreSQL gerenciado e migrations
versionadas executadas antes do build.

## Modelo de deploy

O runtime não executa migrations. O deploy roda:

```bash
npm run build:deploy   # = npm run db:migrate && npm run build
```

Se a migration falhar, o build falha antes de a nova versão subir.

**Publique este serviço antes das aplicações clientes.** Sem ele, nenhuma delas
consegue autenticar.

## Configuração da plataforma

- Build Command: `npm run build:deploy`
- O `@reinas/ui` é uma dependência Git: a plataforma precisa ter `git`
  disponível na instalação. Como o repositório do design system é público, não é
  necessário nenhum segredo.

## Variáveis de ambiente

```env
NODE_ENV=production
DATABASE_URL=postgresql://...
APP_URL=https://id.seu-dominio
SESSION_COOKIE_NAME=reinas_id_session
AUTH_HASH_SECRET=valor-forte-com-32-caracteres-ou-mais

# Uma entrada por aplicação autorizada, com segredo próprio
REINAS_ID_CLIENTS=[{"id":"reinas-poker","name":"Planning Poker","secret":"<segredo-forte>","redirectUris":["https://poker.seu-dominio/auth/callback"]}]

SMTP_HOST=...
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=...
SMTP_PASSWORD=...
SMTP_FROM=Reinas ID <no-reply@seu-dominio>

MAGIC_CODE_TTL_MINUTES=10
MAGIC_CODE_COOLDOWN_SECONDS=60
MAGIC_CODE_MAX_ATTEMPTS=5
MAGIC_CODE_RATE_LIMIT=10
AUTH_CODE_TTL_SECONDS=120
SESSION_TTL_DAYS=30
```

Nunca versione URLs reais de banco, credenciais SMTP, `AUTH_HASH_SECRET` ou
segredos de cliente.

`AUTH_HASH_SECRET` deriva todos os hashes armazenados. Trocá-lo invalida todas as
sessões e todos os códigos pendentes de uma vez.

## Docker

```bash
docker build --target production -t reinas-id .
docker run -p 3001:3001 --env-file .env.production reinas-id
```

O `docker-compose.yml` usa o alvo `development`, com volume montado — serve para
desenvolvimento, não para produção.

## Banco gerenciado

Use a connection string do provedor em `DATABASE_URL`. Se ele oferecer URLs
distintas para conexão direta e pooling, prefira a recomendada para execução
serverless e confirme que o comando de migration aplica DDL corretamente.

## Preview e staging

Preview/staging e produção compartilham o mesmo banco remoto. O risco é
explícito: qualquer build remoto com a mesma `DATABASE_URL` roda migrations no
banco real.

Antes de abrir preview com migrations pendentes, valide localmente:

```bash
npm run lint
npm run typecheck
RUN_DB_TESTS=1 npm test
npm run db:validate
npm run build
```

## Rotação de segredo de cliente

O segredo aparece nos dois lados. Para trocar sem derrubar o login:

1. Adicione uma **segunda entrada** em `REINAS_ID_CLIENTS` com o mesmo
   `redirectUris` e o segredo novo, sob outro `id`.
2. Aponte a aplicação cliente para o novo `client_id`/`secret`.
3. Remova a entrada antiga.

As sessões já emitidas continuam válidas: elas não dependem do segredo.

## Rollback

Rollback da aplicação não desfaz migrations já aplicadas.

Para mudanças de schema arriscadas, use fases:

1. **Expandir:** adicionar estrutura compatível com a versão atual.
2. **Usar:** publicar código que usa a nova estrutura.
3. **Contrair:** remover a estrutura antiga só depois de ninguém usar.

Correções de schema são novas migrations para frente, nunca edição de migrations
já aplicadas.

## Segurança operacional

- Sirva via HTTPS.
- Use `AUTH_HASH_SECRET` único e forte.
- Use um segredo distinto por aplicação cliente.
- Use credenciais PostgreSQL e SMTP restritas.
- Com mais de uma instância, troque o rate limit em memória por um backend
  compartilhado.
- Configure proxies reversos para **substituir**, não anexar, os headers de
  encaminhamento usados no rate limit.
- Revise alertas de dependências antes de publicar.

Para os controles de segurança da aplicação, veja [SECURITY.md](./SECURITY.md).
