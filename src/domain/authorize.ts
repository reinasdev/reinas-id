export type AuthorizeParams = {
  client_id?: string;
  redirect_uri?: string;
  state?: string;
};

/**
 * Recria a query de autorização para carregá-la entre as telas de login.
 * Sem `client_id`/`redirect_uri` o fluxo é uma visita direta ao reinas-id.
 */
export function authorizeQuery(params: AuthorizeParams) {
  const query = new URLSearchParams();
  if (params.client_id) query.set("client_id", params.client_id);
  if (params.redirect_uri) query.set("redirect_uri", params.redirect_uri);
  if (params.state) query.set("state", params.state);
  const value = query.toString();
  return value ? `?${value}` : "";
}

export function hasAuthorizeFlow(params: AuthorizeParams) {
  return Boolean(params.client_id && params.redirect_uri);
}

/** Para onde ir depois de concluir uma etapa do login. */
export function continueTo(params: AuthorizeParams, step: "authorize" | "conta" = "authorize") {
  if (!hasAuthorizeFlow(params)) return "/conta";
  return step === "authorize" ? `/authorize${authorizeQuery(params)}` : "/conta";
}

/** Monta o destino final com o código de autorização. */
export function redirectWithCode(
  redirectUri: string,
  code: string,
  state?: string,
) {
  const url = new URL(redirectUri);
  url.searchParams.set("code", code);
  if (state) url.searchParams.set("state", state);
  return url.toString();
}
