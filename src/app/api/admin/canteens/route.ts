import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { getAllCanteensAdmin, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  return Response.json({ canteens: getAllCanteensAdmin() });
}

export async function PATCH(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || !Number(b.id)) return Response.json({ error: "Data tidak valid." }, { status: 400 });
  const db = getDb();
  const id = Number(b.id);
  const cur = db.prepare("SELECT * FROM canteens WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  if (!cur) return Response.json({ error: "Kantin tidak ditemukan." }, { status: 404 });
  const name = b.name !== undefined ? String(b.name).trim() : String(cur.name);
  if (!name) return Response.json({ error: "Nama kantin wajib diisi." }, { status: 400 });
  db.prepare(
    "UPDATE canteens SET name = ?, tagline = ?, image = ?, rating = ?, queue_count = ?, est_minutes = ?, is_active = ?, sort_order = ? WHERE id = ?"
  ).run(
    name.slice(0, 60),
    b.tagline !== undefined ? String(b.tagline).slice(0, 100) : String(cur.tagline),
    b.image !== undefined ? String(b.image).slice(0, 500) : String(cur.image),
    b.rating !== undefined ? Math.max(0, Math.min(5, Number(b.rating) || 0)) : Number(cur.rating),
    b.queue_count !== undefined ? Math.max(0, Math.floor(Number(b.queue_count) || 0)) : Number(cur.queue_count),
    b.est_minutes !== undefined ? Math.max(1, Math.floor(Number(b.est_minutes) || 10)) : Number(cur.est_minutes),
    b.is_active !== undefined ? (b.is_active ? 1 : 0) : Number(cur.is_active),
    b.sort_order !== undefined ? Math.floor(Number(b.sort_order) || 0) : Number(cur.sort_order),
    id
  );
  return Response.json({ ok: true, canteens: getAllCanteensAdmin() });
}
