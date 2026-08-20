import { NextResponse } from "next/server";
import { logout } from "@/application/auth";
import { findClient } from "@/application/clients";
import { env } from "@/infrastructure/config/env";

/**
 * Encerra a sessão do reinas-id e devolve o navegador para a aplicação.
 * Precisa ser Route Handler: apagar cookie durante o render de uma página
 * não é permitido no Next.
 *
 * Sem isso, sair de uma aplicação apenas a faria entrar de novo no próximo
 * redirecionamento, já que a sessão de identidade continuaria de pé.
 */
function allowedReturn(clientId: string | null, returnTo: string | null) {
  const client = findClient(clientId);
  if (!client || !returnTo) return null;
  try {
    const target = new URL(returnTo);
    const origins = new Set(
      client.redirectUris.map((uri) => new URL(uri).origin),
    );
    return origins.has(target.origin) ? target.toString() : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const destination =
    allowedReturn(params.get("client_id"), params.get("return_to")) ??
    new URL("/login?saiu=1", env.APP_URL).toString();

  await logout();

  const response = NextResponse.redirect(destination);
  response.cookies.delete(env.SESSION_COOKIE_NAME);
  return response;
}
