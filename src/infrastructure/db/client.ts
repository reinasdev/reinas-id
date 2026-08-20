import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/infrastructure/config/env";
import * as schema from "./schema";

const globalDb = globalThis as unknown as { reinasIdPool?: Pool };
export const pool =
  globalDb.reinasIdPool ??
  new Pool({
    connectionString: env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
  });
if (env.NODE_ENV !== "production") globalDb.reinasIdPool = pool;

export const db = drizzle(pool, { schema });
