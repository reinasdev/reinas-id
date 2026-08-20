import { z } from "zod";

const envBoolean = z
  .enum(["true", "false", "1", "0"])
  .transform((value) => value === "true" || value === "1");

/**
 * Aplicações que podem trocar um código de autorização por uma sessão.
 * Formato: [{ "id": "reinas-poker", "secret": "...", "redirectUris": ["http://localhost:3000/auth/callback"] }]
 */
const clientSchema = z.object({
  id: z.string().min(1),
  secret: z.string().min(16),
  name: z.string().default("Aplicação"),
  redirectUris: z.array(z.string().url()).min(1),
});

const clientsSchema = z
  .string()
  .default(
    '[{"id":"reinas-poker","name":"Planning Poker","secret":"development-client-secret-change-me","redirectUris":["http://localhost:3000/auth/callback"]}]',
  )
  .transform((raw, ctx) => {
    try {
      return z.array(clientSchema).parse(JSON.parse(raw));
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "REINAS_ID_CLIENTS deve ser um JSON válido de aplicações",
      });
      return z.NEVER;
    }
  });

const schema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  DATABASE_URL: z
    .string()
    .url()
    .default("postgresql://reinas_id:reinas_id@localhost:5433/reinas_id"),
  APP_URL: z.string().url().default("http://localhost:3001"),
  SESSION_COOKIE_NAME: z.string().default("reinas_id_session"),
  AUTH_HASH_SECRET: z
    .string()
    .min(32)
    .default("development-secret-change-me-32-chars"),
  REINAS_ID_CLIENTS: clientsSchema,
  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: z.coerce.number().int().default(1025),
  SMTP_SECURE: envBoolean.default("false"),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().default("Reinas ID <no-reply@reinas-id.local>"),
  MAGIC_CODE_TTL_MINUTES: z.coerce.number().int().default(10),
  MAGIC_CODE_COOLDOWN_SECONDS: z.coerce.number().int().default(60),
  MAGIC_CODE_MAX_ATTEMPTS: z.coerce.number().int().default(5),
  /** Pedidos de código por IP dentro da janela. */
  MAGIC_CODE_RATE_LIMIT: z.coerce.number().int().min(1).default(10),
  MAGIC_CODE_RATE_WINDOW_SECONDS: z.coerce.number().int().min(1).default(60),
  AUTH_CODE_TTL_SECONDS: z.coerce.number().int().default(120),
  SESSION_TTL_DAYS: z.coerce.number().int().default(30),
});

export const env = schema.parse(process.env);
