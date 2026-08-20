import { describe, expect, it } from "vitest";
import {
  assertClientCredentials,
  findClient,
  isAllowedRedirect,
  resolveAuthorizeRequest,
} from "../clients";

const CLIENT_ID = "reinas-poker";
const SECRET = "development-client-secret-change-me";
const REDIRECT = "http://localhost:3000/auth/callback";

describe("aplicações autorizadas", () => {
  it("encontra a aplicação cadastrada", () =>
    expect(findClient(CLIENT_ID)?.id).toBe(CLIENT_ID));

  it.each([undefined, null, "", "desconhecida"])(
    "não encontra aplicação para %s",
    (value) => expect(findClient(value)).toBeNull(),
  );

  it("exige correspondência exata do redirect_uri", () => {
    const client = findClient(CLIENT_ID)!;
    expect(isAllowedRedirect(client, REDIRECT)).toBe(true);
    expect(isAllowedRedirect(client, `${REDIRECT}/`)).toBe(false);
    expect(isAllowedRedirect(client, "http://evil.test/callback")).toBe(false);
  });

  it("valida credenciais servidor-a-servidor", () => {
    expect(assertClientCredentials(CLIENT_ID, SECRET).id).toBe(CLIENT_ID);
    expect(() => assertClientCredentials(CLIENT_ID, "errado")).toThrow();
    expect(() => assertClientCredentials("outra", SECRET)).toThrow();
    expect(() => assertClientCredentials(undefined, SECRET)).toThrow();
  });

  it("recusa pedido de autorização com redirect não cadastrado", () => {
    expect(
      resolveAuthorizeRequest({
        clientId: CLIENT_ID,
        redirectUri: "http://evil.test/callback",
      }),
    ).toBeNull();
    expect(
      resolveAuthorizeRequest({ clientId: CLIENT_ID, redirectUri: REDIRECT }),
    ).toMatchObject({ redirectUri: REDIRECT });
  });
});
