import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { getDb, getTables } from "@/lib/db";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!getRequestSession(req)) return unauthorized();
  const { id } = await params;
  const tableId = Number(id);
  const db = getDb();
  const cur = db.prepare("SELECT * FROM canteen_tables WHERE id = ?").get(tableId) as Record<string, unknown> | undefined;
  if (!cur) return Response.json({ error: "Meja tidak ditemukan." }, { status: 404 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return Response.json({ error: "Data tidak valid." }, { status: 400 });
  const number = b.number !== undefined ? String(b.number).trim().slice(0, 20) : String(cur.number);
  if (!number) return Response.json({ error: "Nomor meja wajib diisi." }, { status: 400 });
  const duplicate = db
    .prepare("SELECT id FROM canteen_tables WHERE lower(number) = lower(?) AND id <> ?")
    .get(number, tableId);
  if (duplicate) return Response.json({ error: "Nomor meja tersebut sudah dipakai." }, { status: 400 });
  db.prepare("UPDATE canteen_tables SET number = ?, is_active = ? WHERE id = ?").run(
    number,
    b.is_active !== undefined ? (b.is_active ? 1 : 0) : Number(cur.is_active),
    tableId
  );
  return Response.json({ ok: true, tables: getTables(false) });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!getRequestSession(req)) return unauthorized();
  const { id } = await params;
  const db = getDb();
  const r = db.prepare("DELETE FROM canteen_tables WHERE id = ?").run(Number(id));
  if (!r.changes) return Response.json({ error: "Meja tidak ditemukan." }, { status: 404 });
  return Response.json({ ok: true, tables: getTables(false) });
}
