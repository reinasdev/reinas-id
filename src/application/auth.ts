import { and, desc, eq, gt, isNull, lt, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { DomainError, invalidGrant, unauthenticated } from "@/domain/errors";
import { emailSchema, magicCodeSchema, nameSchema } from "@/domain/validation";
import { env } from "@/infrastructure/config/env";
import { db } from "@/infrastructure/db/client";
import { authCodes, magicCodes, sessions, users } from "@/infrastructure/db/schema";
import { sendMagicCode } from "@/infrastructure/email/mailer";
import {
  keyedHash,
  magicCode,
  opaqueToken,
} from "@/infrastructure/security/crypto";
import type { Client } from "./clients";

const MAGIC_CODE_RESPONSE = "Se o email for válido, um código será enviado.";

export type PublicUser = {
  id: string;
  email: string;
  name: string | null;
};

type MagicCodeRecord = {
  id: string;
  code_hash: string;
  attempts: number;
  expires_at: Date;
};

const addMinutes = (value: number) => new Date(Date.now() + value * 60_000);
const addSeconds = (value: number) => new Date(Date.now() + value * 1000);
const addDays = (value: number) => new Date(Date.now() + value * 86_400_000);

const toPublicUser = (user: typeof users.$inferSelect): PublicUser => ({
  id: user.id,
  email: user.email,
  name: user.name,
});

function hashMagicCode(email: string, code: string) {
  return keyedHash(`${email}:${code}`);
}

// Magic code -----------------------------------------------------------------

async function findRecentUnconsumedCode(email: string) {
  const cutoff = new Date(Date.now() - env.MAGIC_CODE_COOLDOWN_SECONDS * 1000);
  const [recent] = await db
    .select({ id: magicCodes.id })
    .from(magicCodes)
    .where(
      and(
        eq(magicCodes.email, email),
        isNull(magicCodes.consumedAt),
        gt(magicCodes.createdAt, cutoff),
      ),
    )
    .orderBy(desc(magicCodes.createdAt))
    .limit(1);
  return recent ?? null;
}

export async function requestMagicCode(rawEmail: string) {
  const email = emailSchema.parse(rawEmail);

  if (!(await findRecentUnconsumedCode(email))) {
    const code = magicCode();
    await db.insert(magicCodes).values({
      email,
      codeHash: hashMagicCode(email, code),
      expiresAt: addMinutes(env.MAGIC_CODE_TTL_MINUTES),
    });
    await sendMagicCode(email, code);
  }

  return { message: MAGIC_CODE_RESPONSE };
}

async function createSessionForCode(email: string, code: string) {
  return db.transaction(async (tx) => {
    const rows = await tx.execute(
      sql`select * from magic_codes where email=${email} and consumed_at is null order by created_at desc limit 1 for update`,
    );
    const record = rows.rows[0] as MagicCodeRecord | undefined;

    if (
      !record ||
      new Date(record.expires_at) <= new Date() ||
      record.attempts >= env.MAGIC_CODE_MAX_ATTEMPTS
    ) {
      return { invalid: true as const };
    }

    if (record.code_hash !== hashMagicCode(email, code)) {
      await tx
        .update(magicCodes)
        .set({ attempts: record.attempts + 1 })
        .where(eq(magicCodes.id, record.id));
      return { invalid: true as const };
    }

    await tx
      .update(magicCodes)
      .set({ consumedAt: new Date() })
      .where(and(eq(magicCodes.id, record.id), isNull(magicCodes.consumedAt)));

    let [user] = await tx
      .select()
      .from(users)
      .where(sql`lower(${users.email})=${email}`)
      .limit(1);

    if (!user) [user] = await tx.insert(users).values({ email }).returning();

    const token = opaqueToken();
    await tx.insert(sessions).values({
      userId: user.id,
      tokenHash: keyedHash(token),
      expiresAt: addDays(env.SESSION_TTL_DAYS),
    });

    return { invalid: false as const, user, token };
  });
}

// Sessão do próprio reinas-id (navegador) ------------------------------------

async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(env.SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    maxAge: env.SESSION_TTL_DAYS * 86_400,
  });
}

export async function verifyMagicCode(rawEmail: string, rawCode: string) {
  const email = emailSchema.parse(rawEmail);
  const code = magicCodeSchema.parse(rawCode);
  const result = await createSessionForCode(email, code);

  if (result.invalid)
    throw new DomainError("INVALID_CODE", "Código inválido ou expirado", 400);

  await setSessionCookie(result.token);
  return toPublicUser(result.user);
}

async function findUserByToken(token: string) {
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.tokenHash, keyedHash(token)),
        gt(sessions.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return row?.user ?? null;
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const token = (await cookies()).get(env.SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const user = await findUserByToken(token);
  return user ? toPublicUser(user) : null;
}

export async function saveProfile(rawName: string) {
  const current = await getCurrentUser();
  if (!current) throw unauthenticated();
  const name = nameSchema.parse(rawName);
  const [updated] = await db
    .update(users)
    .set({ name, updatedAt: new Date() })
    .where(eq(users.id, current.id))
    .returning();
  return toPublicUser(updated);
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(env.SESSION_COOKIE_NAME)?.value;
  if (token)
    await db.delete(sessions).where(eq(sessions.tokenHash, keyedHash(token)));
  jar.delete(env.SESSION_COOKIE_NAME);
}

// Autorização de aplicações --------------------------------------------------

/** Emite o código de uso único que a aplicação troca por uma sessão própria. */
export async function issueAuthCode(
  userId: string,
  clientId: string,
  redirectUri: string,
) {
  const code = opaqueToken();
  await db.insert(authCodes).values({
    codeHash: keyedHash(code),
    userId,
    clientId,
    redirectUri,
    expiresAt: addSeconds(env.AUTH_CODE_TTL_SECONDS),
  });
  return code;
}

/**
 * Troca o código por um token de sessão da aplicação. O código é consumido
 * dentro da mesma transação, então uma segunda troca sempre falha.
 */
export async function exchangeAuthCode(
  rawCode: unknown,
  client: Client,
  redirectUri: unknown,
) {
  if (typeof rawCode !== "string" || typeof redirectUri !== "string")
    throw invalidGrant();

  return db.transaction(async (tx) => {
    const [record] = await tx
      .select()
      .from(authCodes)
      .where(
        and(
          eq(authCodes.codeHash, keyedHash(rawCode)),
          isNull(authCodes.consumedAt),
          gt(authCodes.expiresAt, new Date()),
        ),
      )
      .limit(1);

    if (
      !record ||
      record.clientId !== client.id ||
      record.redirectUri !== redirectUri
    )
      throw invalidGrant();

    const consumed = await tx
      .update(authCodes)
      .set({ consumedAt: new Date() })
      .where(
        and(eq(authCodes.id, record.id), isNull(authCodes.consumedAt)),
      )
      .returning({ id: authCodes.id });
    if (!consumed.length) throw invalidGrant();

    const [user] = await tx
      .select()
      .from(users)
      .where(eq(users.id, record.userId))
      .limit(1);
    if (!user) throw invalidGrant();

    const token = opaqueToken();
    const expiresAt = addDays(env.SESSION_TTL_DAYS);
    await tx.insert(sessions).values({
      userId: user.id,
      tokenHash: keyedHash(token),
      clientId: client.id,
      expiresAt,
    });

    return { token, expiresAt, user: toPublicUser(user) };
  });
}

/** Diz se o token ainda vale e devolve o usuário associado. */
export async function introspect(token: unknown) {
  if (typeof token !== "string" || !token) return { active: false as const };
  const user = await findUserByToken(token);
  if (!user) return { active: false as const };
  return { active: true as const, user: toPublicUser(user) };
}

export async function revokeSession(token: unknown) {
  if (typeof token !== "string" || !token) return;
  await db.delete(sessions).where(eq(sessions.tokenHash, keyedHash(token)));
}

/** Atualiza o nome a partir de uma aplicação cliente autenticada. */
export async function updateNameByToken(token: unknown, rawName: unknown) {
  const session = await introspect(token);
  if (!session.active) throw unauthenticated();
  const name = nameSchema.parse(rawName);
  const [updated] = await db
    .update(users)
    .set({ name, updatedAt: new Date() })
    .where(eq(users.id, session.user.id))
    .returning();
  return toPublicUser(updated);
}

/** Limpeza oportunista de códigos e sessões vencidos. */
export async function purgeExpired() {
  const now = new Date();
  await db.delete(authCodes).where(lt(authCodes.expiresAt, now));
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db.delete(magicCodes).where(lt(magicCodes.expiresAt, now));
}
