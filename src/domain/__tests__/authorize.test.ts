import { describe, expect, it } from "vitest";
import {
  authorizeQuery,
  continueTo,
  hasAuthorizeFlow,
  redirectWithCode,
} from "../authorize";

const FLOW = {
  client_id: "reinas-poker",
  redirect_uri: "http://localhost:3000/auth/callback",
  state: "/sp01",
};

describe("fluxo de autorização", () => {
  it("recria a query completa entre as telas", () => {
    const query = new URLSearchParams(authorizeQuery(FLOW).slice(1));
    expect(query.get("client_id")).toBe("reinas-poker");
    expect(query.get("redirect_uri")).toBe(FLOW.redirect_uri);
    expect(query.get("state")).toBe("/sp01");
  });

  it("devolve query vazia em visita direta", () => {
    expect(authorizeQuery({})).toBe("");
    expect(hasAuthorizeFlow({})).toBe(false);
  });

  it("só considera fluxo com client e redirect juntos", () => {
    expect(hasAuthorizeFlow({ client_id: "reinas-poker" })).toBe(false);
    expect(hasAuthorizeFlow(FLOW)).toBe(true);
  });

  it("continua no authorize durante o fluxo e na conta fora dele", () => {
    expect(continueTo(FLOW)).toBe(`/authorize${authorizeQuery(FLOW)}`);
    expect(continueTo({})).toBe("/conta");
  });

  it("acrescenta code e state ao destino sem perder a query existente", () => {
    const url = new URL(
      redirectWithCode(
        "http://localhost:3000/auth/callback?tenant=acme",
        "code-abc",
        "/sp01",
      ),
    );
    expect(url.searchParams.get("tenant")).toBe("acme");
    expect(url.searchParams.get("code")).toBe("code-abc");
    expect(url.searchParams.get("state")).toBe("/sp01");
  });

  it("omite o state quando não há destino", () => {
    const url = new URL(
      redirectWithCode("http://localhost:3000/auth/callback", "code-abc"),
    );
    expect(url.searchParams.has("state")).toBe(false);
  });
});
