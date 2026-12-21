import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { getDb, getTables } from "@/lib/db";
import { randomToken } from "@/lib/crypto";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  return Response.json({ tables: getTables(false) });
}

export async function POST(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return Response.json({ error: "Data tidak valid." }, { status: 400 });
  const number = String(b.number || "").trim();
  if (!number) return Response.json({ error: "Nomor meja wajib diisi." }, { status: 400 });
  const db = getDb();
  const existing = db.prepare("SELECT id FROM canteen_tables WHERE lower(number) = lower(?)").get(number.slice(0, 20));
  if (existing) return Response.json({ error: "Nomor meja tersebut sudah dipakai." }, { status: 400 });
  const r = db
    .prepare("INSERT INTO canteen_tables (number, token, is_active) VALUES (?, ?, 1)")
    .run(number.slice(0, 20), `meja-${randomToken(8)}`);
  return Response.json({ id: Number(r.lastInsertRowid), tables: getTables(false) }, { status: 201 });
}
