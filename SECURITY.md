# Política de Segurança

## Reporte de vulnerabilidades

Não divulgue vulnerabilidades de segurança em issues públicas.

Use o recurso de private vulnerability reporting do GitHub, se estiver
habilitado. Se não estiver, contate o mantenedor do repositório diretamente
antes de publicar detalhes.

Inclua no reporte:

- rota, fluxo ou componente afetado;
- passos de reprodução;
- impacto esperado;
- logs ou screenshots relevantes com segredos removidos.

## Versão suportada

O repositório é mantido a partir da branch `main`. Correções de segurança são
aplicadas apenas ao código ativo.

## Fronteira de confiança

Este é o único serviço que guarda credenciais. As aplicações clientes nunca veem
email de código, hash de sessão ou segredo de outra aplicação — recebem apenas um
token opaco que trocam por dados do usuário.

## Controles

### Código de acesso

- Solicitações de login retornam resposta neutra, para reduzir enumeração de contas.
- Códigos são numéricos, aleatórios, hasheados com HMAC junto do email
  normalizado, expiram em dez minutos, têm tentativas limitadas e são consumidos
  com lock de linha (`select … for update`).
- Pedidos de código são limitados por IP, e há cooldown por email.

### Sessões

- Tokens de sessão são bytes aleatórios; só o HMAC é armazenado.
- Cookies usam `HttpOnly`, `SameSite=Lax`, escopo de path e `Secure` em produção.
- Sessões expiradas são descartadas na limpeza oportunista, junto de códigos
  vencidos.

### Autorização de aplicações

- O código de autorização é de uso único, vive dois minutos, é preso ao
  `client_id` e ao `redirect_uri` do pedido, e é consumido dentro da mesma
  transação que emite a sessão.
- `redirect_uri` precisa bater **exatamente** com um valor cadastrado. O
  `return_to` do logout é aceito só se a origem for a de um redirect cadastrado.
- Segredos de aplicação são comparados em tempo constante.
- As rotas servidor-a-servidor (`/api/oauth/token`, `/api/sessions/introspect`,
  `/api/sessions/revoke`, `/api/users/me`) exigem `client_id` + `client_secret`.
- Rotas usadas pelo navegador validam mesma origem.

## Logs

Logs estruturados excluem códigos, tokens, segredos de cliente, hashes e emails.

## Requisitos de produção

- Sirva via HTTPS.
- Use `AUTH_HASH_SECRET` forte e único — ele deriva todos os hashes armazenados.
- Use um segredo distinto por aplicação cliente.
- Use credenciais PostgreSQL e SMTP restritas.
- Com múltiplas instâncias, troque o rate limit em memória por um backend
  compartilhado.
- Configure proxies reversos para **substituir**, não anexar, os headers de
  encaminhamento usados no rate limit.
- Revise alertas de auditoria de dependências antes do deploy.

Detalhes operacionais ficam em [DEPLOYMENT.md](./DEPLOYMENT.md).
