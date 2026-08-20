import { describe, expect, it } from "vitest";
import { keyedHash, magicCode, opaqueToken, secretsMatch } from "../crypto";

describe("primitivas de segurança", () => {
  it("gera código de seis dígitos, inclusive com zeros à esquerda", () => {
    for (let i = 0; i < 50; i += 1) expect(magicCode()).toMatch(/^\d{6}$/);
  });

  it("gera tokens opacos distintos e longos", () => {
    const tokens = new Set(Array.from({ length: 20 }, opaqueToken));
    expect(tokens.size).toBe(20);
    for (const token of tokens) expect(token.length).toBeGreaterThan(30);
  });

  it("produz hash determinístico que não revela o valor", () => {
    const token = opaqueToken();
    expect(keyedHash(token)).toBe(keyedHash(token));
    expect(keyedHash(token)).not.toContain(token);
    expect(keyedHash(token)).toHaveLength(64);
  });

  it("compara segredos sem vazar o tamanho", () => {
    expect(secretsMatch("segredo", "segredo")).toBe(true);
    expect(secretsMatch("segredo", "segred0")).toBe(false);
    expect(secretsMatch("segredo", "outro-segredo-bem-maior")).toBe(false);
  });
});
