export class DomainError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export const unauthenticated = () =>
  new DomainError("UNAUTHENTICATED", "Autenticação necessária", 401);
export const invalidClient = () =>
  new DomainError("INVALID_CLIENT", "Aplicação não autorizada", 401);
export const invalidGrant = () =>
  new DomainError("INVALID_GRANT", "Código inválido ou expirado", 400);
