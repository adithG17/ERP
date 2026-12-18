import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/core/db";

export async function GET() {
  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({ ok: true, db: "connected" });
  } catch (err) {
    return NextResponse.json(
      { ok: false, db: "disconnected", error: err instanceof Error ? err.message : "DB error" },
      { status: 500 }
    );
  }
}
