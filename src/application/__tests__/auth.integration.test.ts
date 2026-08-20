import { beforeEach, describe, expect, it, vi } from "vitest";
import { desc, eq } from "drizzle-orm";
import { db } from "@/infrastructure/db/client";
import {
  authCodes,
  magicCodes,
  sessions,
  users,
} from "@/infrastructure/db/schema";
import { env } from "@/infrastructure/config/env";

const state = vi.hoisted(() => ({
  sent: [] as Array<{ email: string; code: string }>,
  values: new Map<string, string>(),
  options: undefined as Record<string, unknown> | undefined,
}));

vi.mock("@/infrastructure/email/mailer", () => ({
  sendMagicCode: async (email: string, code: string) => {
    state.sent.push({ email, code });
  },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      state.values.has(name) ? { value: state.values.get(name) } : undefined,
    set: (name: string, value: string, options: Record<string, unknown>) => {
      state.values.set(name, value);
      state.options = options;
    },
    delete: (name: string) => state.values.delete(name),
  }),
}));

import {
  exchangeAuthCode,
  getCurrentUser,
  introspect,
  issueAuthCode,
  logout,
  purgeExpired,
  requestMagicCode,
  revokeSession,
  saveProfile,
  updateNameByToken,
  verifyMagicCode,
} from "../auth";
import { findClient } from "../clients";

const CLIENT = findClient("reinas-poker")!;
const REDIRECT = CLIENT.redirectUris[0];

async function signIn(email: string) {
  await requestMagicCode(email);
  const last = state.sent[state.sent.length - 1];
  return verifyMagicCode(email, last.code);
}

describe.skipIf(process.env.RUN_DB_TESTS !== "1")(
  "autenticação por código mágico",
  () => {
    beforeEach(async () => {
      state.sent.length = 0;
      state.values.clear();
      state.options = undefined;
      await db.delete(authCodes);
      await db.delete(sessions);
      await db.delete(magicCodes);
      await db.delete(users);
    });

    it("guarda o código com hash e abre sessão em cookie opaco", async () => {
      await requestMagicCode(" Person@Example.com ");
      expect(state.sent).toHaveLength(1);
      expect(state.sent[0].email).toBe("person@example.com");

      const [{ codeHash }] = await db.select().from(magicCodes);
      expect(codeHash).not.toContain(state.sent[0].code);

      const user = await verifyMagicCode(
        "person@example.com",
        state.sent[0].code,
      );
      expect(user.name).toBeNull();
      expect(state.options).toMatchObject({
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: env.SESSION_TTL_DAYS * 86_400,
      });

      const [{ tokenHash }] = await db.select().from(sessions);
      expect(tokenHash).not.toBe(state.values.get(env.SESSION_COOKIE_NAME));

      await expect(
        verifyMagicCode("person@example.com", state.sent[0].code),
      ).rejects.toMatchObject({ code: "INVALID_CODE" });
    });

    it("recusa código expirado e bloqueia após cinco tentativas", async () => {
      await requestMagicCode("expired@example.com");
      await db
        .update(magicCodes)
        .set({ expiresAt: new Date(0) })
        .where(eq(magicCodes.email, "expired@example.com"));
      await expect(
        verifyMagicCode("expired@example.com", state.sent[0].code),
      ).rejects.toMatchObject({ code: "INVALID_CODE" });

      await requestMagicCode("attempts@example.com");
      const wrong = state.sent[1].code === "000000" ? "000001" : "000000";
      for (let attempt = 0; attempt < 5; attempt += 1)
        await expect(
          verifyMagicCode("attempts@example.com", wrong),
        ).rejects.toMatchObject({ code: "INVALID_CODE" });

      const [record] = await db
        .select()
        .from(magicCodes)
        .where(eq(magicCodes.email, "attempts@example.com"))
        .orderBy(desc(magicCodes.createdAt));
      expect(record.attempts).toBe(5);

      await expect(
        verifyMagicCode("attempts@example.com", state.sent[1].code),
      ).rejects.toMatchObject({ code: "INVALID_CODE" });
    });

    it("reaproveita o perfil salvo em sessões seguintes", async () => {
      await signIn("profile@example.com");
      await saveProfile("Ada Lovelace");
      expect((await getCurrentUser())?.name).toBe("Ada Lovelace");

      await logout();
      expect(await getCurrentUser()).toBeNull();

      await db.delete(magicCodes);
      const again = await signIn("profile@example.com");
      expect(again.name).toBe("Ada Lovelace");
    });

    it("permite novo código assim que o anterior é consumido", async () => {
      await signIn("return@example.com");
      await requestMagicCode("return@example.com");
      expect(state.sent).toHaveLength(2);
      await expect(
        verifyMagicCode("return@example.com", state.sent[1].code),
      ).resolves.toMatchObject({ email: "return@example.com" });
    });
  },
);

describe.skipIf(process.env.RUN_DB_TESTS !== "1")(
  "autorização de aplicações",
  () => {
    beforeEach(async () => {
      state.sent.length = 0;
      state.values.clear();
      await db.delete(authCodes);
      await db.delete(sessions);
      await db.delete(magicCodes);
      await db.delete(users);
    });

    it("troca o código por uma sessão e o invalida em seguida", async () => {
      const user = await signIn("app@example.com");
      const code = await issueAuthCode(user.id, CLIENT.id, REDIRECT);

      const granted = await exchangeAuthCode(code, CLIENT, REDIRECT);
      expect(granted.user.id).toBe(user.id);
      expect(granted.token.length).toBeGreaterThan(30);

      await expect(
        exchangeAuthCode(code, CLIENT, REDIRECT),
      ).rejects.toMatchObject({ code: "INVALID_GRANT" });
    });

    it("recusa a troca quando o redirect_uri não é o mesmo do pedido", async () => {
      const user = await signIn("mismatch@example.com");
      const code = await issueAuthCode(user.id, CLIENT.id, REDIRECT);
      await expect(
        exchangeAuthCode(code, CLIENT, "http://evil.test/callback"),
      ).rejects.toMatchObject({ code: "INVALID_GRANT" });
    });

    it("recusa código expirado", async () => {
      const user = await signIn("expired-code@example.com");
      const code = await issueAuthCode(user.id, CLIENT.id, REDIRECT);
      await db.update(authCodes).set({ expiresAt: new Date(0) });
      await expect(
        exchangeAuthCode(code, CLIENT, REDIRECT),
      ).rejects.toMatchObject({ code: "INVALID_GRANT" });
    });

    it("introspecta, atualiza o nome e revoga a sessão da aplicação", async () => {
      const user = await signIn("session@example.com");
      const code = await issueAuthCode(user.id, CLIENT.id, REDIRECT);
      const { token } = await exchangeAuthCode(code, CLIENT, REDIRECT);

      expect(await introspect(token)).toMatchObject({
        active: true,
        user: { id: user.id },
      });

      const renamed = await updateNameByToken(token, "Grace Hopper");
      expect(renamed.name).toBe("Grace Hopper");
      expect((await introspect(token)).user?.name).toBe("Grace Hopper");

      await revokeSession(token);
      expect(await introspect(token)).toEqual({ active: false });
    });

    it("trata token desconhecido como sessão inativa", async () => {
      expect(await introspect("nao-existe")).toEqual({ active: false });
      expect(await introspect("")).toEqual({ active: false });
      expect(await introspect(undefined)).toEqual({ active: false });
    });

    it("descarta códigos e sessões vencidos na limpeza", async () => {
      const user = await signIn("purge@example.com");
      await issueAuthCode(user.id, CLIENT.id, REDIRECT);
      await db.update(authCodes).set({ expiresAt: new Date(0) });
      await db.update(sessions).set({ expiresAt: new Date(0) });

      await purgeExpired();

      expect(await db.select().from(authCodes)).toHaveLength(0);
      expect(await db.select().from(sessions)).toHaveLength(0);
    });
  },
);
