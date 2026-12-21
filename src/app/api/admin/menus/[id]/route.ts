import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { getAdminMenus, getDb } from "@/lib/db";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!getRequestSession(req)) return unauthorized();
  const { id } = await params;
  const menuId = Number(id);
  const db = getDb();
  const current = db.prepare("SELECT * FROM menus WHERE id = ?").get(menuId) as Record<string, unknown> | undefined;
  if (!current) return Response.json({ error: "Menu tidak ditemukan." }, { status: 404 });

  const currentRaw = await req.json().catch(() => null);
  if (!currentRaw || typeof currentRaw !== "object") return Response.json({ error: "Data tidak valid." }, { status: 400 });
  const b = currentRaw as Record<string, unknown>;

  const canteenId = b.canteen_id !== undefined ? Number(b.canteen_id) : Number(current.canteen_id);
  const name = b.name !== undefined ? String(b.name).trim() : String(current.name);
  const price = b.price !== undefined ? Math.round(Number(b.price)) : Number(current.price);
  if (!name) return Response.json({ error: "Nama menu wajib diisi." }, { status: 400 });
  if (!Number.isFinite(price) || price < 0) return Response.json({ error: "Harga tidak valid." }, { status: 400 });

  let categoryId = current.category_id as number | null;
  if (b.new_category && String(b.new_category).trim()) {
    const cname = String(b.new_category).trim();
    const existing = db.prepare("SELECT id FROM categories WHERE canteen_id = ? AND lower(name) = lower(?)").get(canteenId, cname) as
      | { id: number }
      | undefined;
    if (existing) categoryId = existing.id;
    else {
      const max = (db.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories WHERE canteen_id = ?").get(canteenId) as { m: number }).m;
      categoryId = Number(db.prepare("INSERT INTO categories (canteen_id, name, sort_order) VALUES (?, ?, ?)").run(canteenId, cname, max + 1).lastInsertRowid);
    }
  } else if (b.category_id !== undefined) {
    const cid = Number(b.category_id);
    const row = cid > 0 ? db.prepare("SELECT id FROM categories WHERE id = ? AND canteen_id = ?").get(cid, canteenId) : null;
    categoryId = row ? cid : null;
  }

  db.prepare(
    `UPDATE menus SET canteen_id = ?, category_id = ?, name = ?, description = ?, price = ?, est_minutes = ?, image = ?, is_available = ?, sort_order = ?
     WHERE id = ?`
  ).run(
    canteenId,
    categoryId,
    name.slice(0, 120),
    b.description !== undefined ? String(b.description).slice(0, 400) : String(current.description),
    price,
    b.est_minutes !== undefined ? Math.max(1, Math.min(240, Math.floor(Number(b.est_minutes) || 5))) : Number(current.est_minutes),
    b.image !== undefined ? String(b.image).slice(0, 500) : String(current.image),
    b.is_available !== undefined ? (b.is_available ? 1 : 0) : Number(current.is_available),
    b.sort_order !== undefined ? Math.floor(Number(b.sort_order) || 0) : Number(current.sort_order),
    menuId
  );
  return Response.json({ ok: true, menus: getAdminMenus() });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!getRequestSession(req)) return unauthorized();
  const { id } = await params;
  const menuId = Number(id);
  const db = getDb();
  const existing = db.prepare("SELECT id FROM menus WHERE id = ?").get(menuId);
  if (!existing) return Response.json({ error: "Menu tidak ditemukan." }, { status: 404 });
  db.prepare("DELETE FROM menus WHERE id = ?").run(menuId);
  return Response.json({ ok: true, menus: getAdminMenus() });
}
