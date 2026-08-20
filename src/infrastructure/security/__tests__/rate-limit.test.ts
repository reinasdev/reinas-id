import { describe, expect, it } from "vitest";
import { assertRateLimit } from "../rate-limit";

const key = (suffix: string) => `test:${suffix}:${crypto.randomUUID()}`;

describe("rate limit", () => {
  it("libera até o limite e barra a próxima tentativa", () => {
    const bucket = key("limite");
    for (let attempt = 0; attempt < 3; attempt += 1)
      expect(() => assertRateLimit(bucket, 3, 60_000)).not.toThrow();
    expect(() => assertRateLimit(bucket, 3, 60_000)).toThrow("RATE_LIMITED");
  });

  it("conta cada chave separadamente", () => {
    const first = key("a");
    const second = key("b");
    assertRateLimit(first, 1, 60_000);
    expect(() => assertRateLimit(first, 1, 60_000)).toThrow("RATE_LIMITED");
    expect(() => assertRateLimit(second, 1, 60_000)).not.toThrow();
  });

  it("reabre a janela depois que ela expira", async () => {
    const bucket = key("janela");
    assertRateLimit(bucket, 1, 20);
    expect(() => assertRateLimit(bucket, 1, 20)).toThrow("RATE_LIMITED");
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(() => assertRateLimit(bucket, 1, 20)).not.toThrow();
  });
});
