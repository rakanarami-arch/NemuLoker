import { runtime as load } from "@/lib/server";
import { catalogQuery } from "@/lib/catalog-query";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const { db } = await load("database");
    // Check the actual catalog query so a SQL compatibility failure cannot
    // report healthy merely because the jobs table exists.
    await db.rows(catalogQuery + " LIMIT 1");
    await db.rows("SELECT id FROM user LIMIT 1");
    await db.rows("SELECT 1 FROM saved_jobs LIMIT 1");
    return Response.json({ status: "ok" }, { headers });
  } catch {
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
