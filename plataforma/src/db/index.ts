import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("Falta DATABASE_URL. Copiá .env.example a .env.local y completalo.");
}

/**
 * En desarrollo Next.js recarga los módulos en caliente, así que sin este
 * cache cada recarga abriría un pool nuevo y agotaría las conexiones de
 * Postgres. `max: 5` alcanza de sobra y deja aire en una instancia chica.
 */
const globalForDb = globalThis as unknown as {
  invSql?: ReturnType<typeof postgres>;
};

const client =
  globalForDb.invSql ??
  postgres(connectionString, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.invSql = client;
}

export const db = drizzle(client, { schema });
export { client as sql };
export type Db = typeof db;
