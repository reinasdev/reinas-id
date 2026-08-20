import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("migrations do reinas-id", () => {
  const initial = readFileSync(
    resolve("drizzle/0000_initial_schema.sql"),
    "utf8",
  );
  const journal = JSON.parse(
    readFileSync(resolve("drizzle/meta/_journal.json"), "utf8"),
  ) as { entries: Array<{ idx: number; tag: string }> };

  it("cria as quatro tabelas de identidade", () => {
    for (const table of ["users", "magic_codes", "sessions", "auth_codes"])
      expect(initial).toContain(`CREATE TABLE \"${table}\"`);
  });

  it("garante unicidade de email, token e código de autorização", () => {
    expect(initial).toContain("users_email_lower_unique");
    expect(initial).toContain("sessions_token_hash_unique");
    expect(initial).toContain("auth_codes_code_hash_unique");
  });

  it("indexa as colunas de expiração usadas na limpeza", () => {
    expect(initial).toContain("sessions_expires_idx");
    expect(initial).toContain("auth_codes_expires_idx");
  });

  it("guarda apenas hashes, nunca o segredo em claro", () => {
    expect(initial).toContain('"code_hash"');
    expect(initial).toContain('"token_hash"');
    expect(initial).not.toMatch(/"(code|token|password)" /);
  });

  it("mantém os metadados do Drizzle em ordem", () => {
    expect(journal.entries.map(({ idx, tag }) => ({ idx, tag }))).toEqual([
      { idx: 0, tag: "0000_initial_schema" },
    ]);
  });

  it("não usa drizzle-kit push na automação", () => {
    const packageJson = readFileSync(resolve("package.json"), "utf8");
    const workflow = readFileSync(resolve(".github/workflows/ci.yml"), "utf8");
    expect(`${packageJson}\n${workflow}`).not.toContain("drizzle-kit push");
  });

  it("mantém migrations fora dos entrypoints da aplicação", () => {
    const scripts = (
      JSON.parse(readFileSync(resolve("package.json"), "utf8")) as {
        scripts: Record<string, string>;
      }
    ).scripts;
    expect(scripts.dev).not.toContain("db:migrate");
    expect(scripts.start).not.toContain("db:migrate");
    expect(scripts.build).not.toContain("db:migrate");
    expect(scripts["build:deploy"]).toContain("db:migrate");
  });
});
