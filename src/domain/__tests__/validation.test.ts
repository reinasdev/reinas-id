import { describe, expect, it } from "vitest";
import {
  emailSchema,
  magicCodeSchema,
  nameSchema,
  opaqueTokenSchema,
} from "../validation";

describe("validação de identidade", () => {
  it("normaliza o email", () =>
    expect(emailSchema.parse(" USER@Example.COM ")).toBe("user@example.com"));

  it.each(["12345", "1234567", "abcdef", "12 456"])(
    "recusa código mágico inválido %s",
    (value) => expect(() => magicCodeSchema.parse(value)).toThrow(),
  );

  it("aceita um código de seis dígitos", () =>
    expect(magicCodeSchema.parse("012345")).toBe("012345"));

  it("normaliza o nome exibido", () =>
    expect(nameSchema.parse("  Ada Lovelace ")).toBe("Ada Lovelace"));

  it.each(["A", "  "])("recusa nome curto demais %s", (value) =>
    expect(() => nameSchema.parse(value)).toThrow(),
  );

  it("recusa token opaco curto demais", () =>
    expect(() => opaqueTokenSchema.parse("curto")).toThrow());
});
