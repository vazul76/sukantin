import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { getAdminMenus, getAllCanteensAdmin, getAllCategories, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function resolveCategory(canteenId: number, categoryId: unknown, newCategory: unknown): number | null {
  const db = getDb();
  const name = String(newCategory || "").trim();
  if (name) {
    const existing = db.prepare("SELECT id FROM categories WHERE canteen_id = ? AND lower(name) = lower(?)").get(canteenId, name) as
      | { id: number }
      | undefined;
    if (existing) return existing.id;
    const max = (db.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories WHERE canteen_id = ?").get(canteenId) as { m: number }).m;
    return Number(db.prepare("INSERT INTO categories (canteen_id, name, sort_order) VALUES (?, ?, ?)").run(canteenId, name, max + 1).lastInsertRowid);
  }
  const cid = Number(categoryId);
  if (!Number.isInteger(cid) || cid <= 0) return null;
  const row = db.prepare("SELECT id FROM categories WHERE id = ? AND canteen_id = ?").get(cid, canteenId);
  return row ? cid : null;
}

export async function GET(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  return Response.json({ menus: getAdminMenus(), canteens: getAllCanteensAdmin(), categories: getAllCategories() });
}

export async function POST(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  let b: Record<string, unknown> = {};
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Data tidak valid." }, { status: 400 });
  }
  const canteenId = Number(b.canteen_id);
  const name = String(b.name || "").trim();
  const price = Math.round(Number(b.price));
  if (!Number.isInteger(canteenId) || canteenId <= 0) return Response.json({ error: "Kantin wajib dipilih." }, { status: 400 });
  if (!name) return Response.json({ error: "Nama menu wajib diisi." }, { status: 400 });
  if (!Number.isFinite(price) || price < 0) return Response.json({ error: "Harga tidak valid." }, { status: 400 });
  const db = getDb();
  const canteen = db.prepare("SELECT id FROM canteens WHERE id = ?").get(canteenId);
  if (!canteen) return Response.json({ error: "Kantin tidak ditemukan." }, { status: 400 });
  const categoryId = resolveCategory(canteenId, b.category_id, b.new_category);
  const max = (db.prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM menus WHERE canteen_id = ?").get(canteenId) as { m: number }).m;
  const r = db
    .prepare(
      `INSERT INTO menus (canteen_id, category_id, name, description, price, est_minutes, image, is_available, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      canteenId,
      categoryId,
      name.slice(0, 120),
      String(b.description || "").slice(0, 400),
      price,
      Math.max(1, Math.min(240, Math.floor(Number(b.est_minutes) || 5))),
      String(b.image || "").slice(0, 500),
      b.is_available === false || b.is_available === 0 ? 0 : 1,
      Number.isFinite(Number(b.sort_order)) ? Math.floor(Number(b.sort_order)) : max + 1
    );
  return Response.json({ id: Number(r.lastInsertRowid), menus: getAdminMenus() }, { status: 201 });
}
