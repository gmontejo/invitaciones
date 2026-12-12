import { sql as raw } from "drizzle-orm";

import { db } from "@/db";

export const dynamic = "force-dynamic";

/** Healthcheck del contenedor: responde 200 solo si la base contesta. */
export async function GET() {
  try {
    await db.execute(raw`select 1`);
    return Response.json({ status: "ok" });
  } catch {
    return Response.json({ status: "db-unreachable" }, { status: 503 });
  }
}
