import { invalidClient } from "@/domain/errors";
import { env } from "@/infrastructure/config/env";
import { secretsMatch } from "@/infrastructure/security/crypto";

export type Client = (typeof env.REINAS_ID_CLIENTS)[number];

export function findClient(clientId: string | null | undefined) {
  if (!clientId) return null;
  return env.REINAS_ID_CLIENTS.find((client) => client.id === clientId) ?? null;
}

/**
 * O `redirect_uri` precisa bater exatamente com um dos cadastrados.
 * Comparação exata evita que um caminho aberto vire redirecionamento livre.
 */
export function isAllowedRedirect(client: Client, redirectUri: string) {
  return client.redirectUris.includes(redirectUri);
}

/** Valida as credenciais de uma chamada servidor-a-servidor. */
export function assertClientCredentials(
  clientId: unknown,
  clientSecret: unknown,
) {
  if (typeof clientId !== "string" || typeof clientSecret !== "string")
    throw invalidClient();
  const client = findClient(clientId);
  if (!client || !secretsMatch(client.secret, clientSecret))
    throw invalidClient();
  return client;
}

/** Valida os parâmetros de uma requisição de autorização vinda do navegador. */
export function resolveAuthorizeRequest(params: {
  clientId?: string;
  redirectUri?: string;
}) {
  const client = findClient(params.clientId);
  if (!client || !params.redirectUri) return null;
  if (!isAllowedRedirect(client, params.redirectUri)) return null;
  return { client, redirectUri: params.redirectUri };
}
