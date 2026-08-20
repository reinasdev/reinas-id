import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "@/infrastructure/config/env";

export const opaqueToken = () => randomBytes(32).toString("base64url");
export const magicCode = () =>
  randomInt(0, 1_000_000).toString().padStart(6, "0");
export const keyedHash = (value: string) =>
  createHmac("sha256", env.AUTH_HASH_SECRET).update(value).digest("hex");

/** Comparação de segredos resistente a ataques de tempo. */
export function secretsMatch(a: string, b: string) {
  const left = Buffer.from(keyedHash(a), "hex");
  const right = Buffer.from(keyedHash(b), "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}
