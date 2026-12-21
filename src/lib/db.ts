import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { hashPassword, randomToken } from "./crypto";
import type {
  Banner,
  Canteen,
  CartLine,
  Category,
  MenuItem,
  Order,
  OrderBill,
  OrderEvent,
  OrderItem,
  PaymentMethod,
  TableRow,
} from "./types";

const DATA_DIR = path.resolve(/* turbopackIgnore: true */ process.env.DATA_DIR || path.join(process.cwd(), "data"));
const DB_PATH = path.join(DATA_DIR, "sukantin.db");

declare global {
  // eslint-disable-next-line no-var
  var __sukantinDb: Database.Database | undefined;
}

function createDb(): Database.Database {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(path.join(DATA_DIR, "uploads"), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  migrateGlobalTables(db);
  seed(db);
  return db;
}

export function getDb(): Database.Database {
  if (!global.__sukantinDb) global.__sukantinDb = createDb();
  return global.__sukantinDb;
}

export function uploadDir(): string {
  return path.join(DATA_DIR, "uploads");
}

export function dataDir(): string {
  return DATA_DIR;
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS canteens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL DEFAULT '',
      rating REAL NOT NULL DEFAULT 4.8,
      queue_count INTEGER NOT NULL DEFAULT 0,
      est_minutes INTEGER NOT NULL DEFAULT 10,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      canteen_id INTEGER NOT NULL REFERENCES canteens(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS menus (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      canteen_id INTEGER NOT NULL REFERENCES canteens(id) ON DELETE CASCADE,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price INTEGER NOT NULL DEFAULT 0,
      est_minutes INTEGER NOT NULL DEFAULT 5,
      image TEXT NOT NULL DEFAULT '',
      is_available INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      badge TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      subtitle TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL DEFAULT '',
      canteen_id INTEGER REFERENCES canteens(id) ON DELETE SET NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS canteen_tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      is_active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      table_id INTEGER REFERENCES canteen_tables(id) ON DELETE SET NULL,
      table_number TEXT NOT NULL DEFAULT '',
      table_canteen_id INTEGER,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'menunggu',
      status TEXT NOT NULL DEFAULT 'MENUNGGU_PEMBAYARAN',
      total INTEGER NOT NULL DEFAULT 0,
      queue_no INTEGER NOT NULL DEFAULT 0,
      cancel_state TEXT NOT NULL DEFAULT 'none',
      rating INTEGER,
      rating_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      payment_expires_at TEXT
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      menu_id INTEGER,
      canteen_id INTEGER NOT NULL,
      canteen_name TEXT NOT NULL,
      name TEXT NOT NULL,
      image TEXT NOT NULL DEFAULT '',
      price INTEGER NOT NULL,
      qty INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      est_minutes INTEGER NOT NULL DEFAULT 5
    );
    CREATE TABLE IF NOT EXISTS order_bills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      canteen_id INTEGER NOT NULL,
      canteen_name TEXT NOT NULL,
      queue_no INTEGER NOT NULL,
      subtotal INTEGER NOT NULL,
      token TEXT NOT NULL UNIQUE,
      cash_status TEXT NOT NULL DEFAULT 'belum',
      paid_at TEXT
    );
    CREATE TABLE IF NOT EXISTS order_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      label TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const orderColumns = db.prepare("PRAGMA table_info(orders)").all() as Array<{ name: string }>;
  if (!orderColumns.some((c) => c.name === "payment_expires_at")) {
    db.exec("ALTER TABLE orders ADD COLUMN payment_expires_at TEXT");
  }
}

function migrateGlobalTables(db: Database.Database) {
  const columns = db.prepare("PRAGMA table_info(canteen_tables)").all() as Array<{ name: string }>;
  if (!columns.some((c) => c.name === "canteen_id")) return;

  const rows = db.prepare("SELECT id, number, token, is_active FROM canteen_tables ORDER BY id").all() as Array<{
    id: number;
    number: string;
    token: string;
    is_active: number;
  }>;
  if (rows.length === 0) return;

  const firstByNumber = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const key = row.number.trim().toLowerCase();
    if (!firstByNumber.has(key)) firstByNumber.set(key, row);
  }

  db.exec(`
    CREATE TABLE canteen_tables_global (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      is_active INTEGER NOT NULL DEFAULT 1
    );
  `);

  const insertNew = db.prepare("INSERT INTO canteen_tables_global (number, token, is_active) VALUES (?, ?, ?)");
  const remap = db.prepare("UPDATE orders SET table_id = ? WHERE table_id = ?");
  const newIds = new Map<number, number>();

  const apply = db.transaction(() => {
    for (const old of firstByNumber.values()) {
      const r = insertNew.run(old.number, old.token, old.is_active);
      newIds.set(old.id, Number(r.lastInsertRowid));
    }
    for (const [oldId, newId] of newIds) remap.run(newId, oldId);
    db.exec("DROP TABLE canteen_tables");
    db.exec("ALTER TABLE canteen_tables_global RENAME TO canteen_tables");
  });

  db.pragma("foreign_keys = OFF");
  try {
    apply();
  } catch (err) {
    db.exec("DROP TABLE IF EXISTS canteen_tables_global");
    throw err;
  } finally {
    db.pragma("foreign_keys = ON");
  }
}

function seed(db: Database.Database) {
  const count = (db.prepare("SELECT COUNT(*) AS n FROM canteens").get() as { n: number }).n;
  if (count === 0) {
    const insertCanteen = db.prepare(
      "INSERT INTO canteens (slug, name, tagline, image, rating, queue_count, est_minutes, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    const canteens = [
      ["kantin-a", "Kantin A", "Makanan Lezat", "/images/kantin-a.jpg", 5.0, 5, 20, 1],
      ["kantin-b", "Kantin B", "Aneka minuman", "/images/kantin-b.jpg", 4.8, 3, 10, 2],
      ["kantin-c", "Kantin C", "Bakso, mi ayam & soto", "/images/kantin-c.jpg", 4.7, 5, 15, 3],
      ["kantin-d", "Kantin D", "Aneka camilan", "/images/kantin-d.jpg", 4.9, 3, 10, 4],
    ] as const;
    const canteenIds: Record<string, number> = {};
    for (const c of canteens) {
      const r = insertCanteen.run(...c);
      canteenIds[c[0]] = Number(r.lastInsertRowid);
    }

    const insertCategory = db.prepare("INSERT INTO categories (canteen_id, name, sort_order) VALUES (?, ?, ?)");
    const insertMenu = db.prepare(
      `INSERT INTO menus (canteen_id, category_id, name, description, price, est_minutes, image, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const addCategory = (slug: string, name: string, sortOrder: number) =>
      Number(insertCategory.run(canteenIds[slug], name, sortOrder).lastInsertRowid);

    const catANasi = addCategory("kantin-a", "Nasi & mi", 1);
    const catAMinuman = addCategory("kantin-a", "Minuman", 2);
    const menuA: Array<[number, string, string, number, number, string]> = [
      [catANasi, "Nasi Goreng Spesial", "Nasi goreng dengan telur, ayam suwir, dan sayuran segar.", 15000, 10, "/images/nasi-goreng.jpg"],
      [catANasi, "Nasi Ayam Geprek", "Ayam goreng dengan sambal pedas khas.", 12000, 5, "/images/ayam-geprek.jpg"],
      [catANasi, "Mie Goreng", "Mie kuning dengan bumbu khas dan sayuran.", 10000, 8, "/images/mie-goreng.jpg"],
      [catANasi, "Mie Rebus", "Mie kuah dengan telur dan sayuran.", 10000, 8, "/images/mie-goreng.jpg"],
      [catANasi, "Magelangan", "Nasi goreng dan mie dalam satu porsi.", 15000, 10, "/images/nasi-goreng.jpg"],
      [catANasi, "Capcay Sayur", "Tumis aneka sayuran dengan saus gurih.", 13000, 10, "/images/mie-goreng.jpg"],
      [catAMinuman, "Teh Manis", "Teh manis segar dan dingin.", 5000, 3, "/images/es-teh.jpg"],
    ];
    menuA.forEach((m, i) => insertMenu.run(canteenIds["kantin-a"], m[0], m[1], m[2], m[3], m[4], m[5], i + 1));

    const catB = addCategory("kantin-b", "Aneka minuman", 1);
    const menuB: Array<[string, string, number, number, string]> = [
      ["Teh Manis", "Teh manis segar dan dingin.", 5000, 3, "/images/es-teh.jpg"],
      ["Jeruk", "Perasan jeruk segar.", 7000, 4, "/images/es-jeruk.jpg"],
      ["Kopi Susu", "Kopi susu gula aren yang creamy.", 10000, 5, "/images/es-teh.jpg"],
      ["Cokelat", "Cokelat dingin manis yang menyegarkan.", 8000, 4, "/images/es-teh.jpg"],
    ];
    menuB.forEach((m, i) => insertMenu.run(canteenIds["kantin-b"], catB, m[0], m[1], m[2], m[3], m[4], i + 1));

    const catC = addCategory("kantin-c", "Bakso & mi", 1);
    const menuC: Array<[string, string, number, number, string]> = [
      ["Bakso Jumbo", "Bakso urat jumbo dengan kuah kaldu gurih.", 17000, 8, "/images/bakso.jpg"],
      ["Mie Ayam Biasa", "Mie ayam dengan topping ayam kecap.", 12000, 7, "/images/mie-goreng.jpg"],
      ["Mie Ayam Jumbo", "Porsi lebih besar dengan bakso tambahan.", 16000, 9, "/images/mie-goreng.jpg"],
      ["Soto Ayam", "Soto ayam kampung dengan kuah kuning.", 12000, 8, "/images/soto.jpg"],
    ];
    menuC.forEach((m, i) => insertMenu.run(canteenIds["kantin-c"], catC, m[0], m[1], m[2], m[3], m[4], i + 1));

    const catD = addCategory("kantin-d", "Camilan", 1);
    const menuD: Array<[string, string, number, number, string]> = [
      ["Risol", "Risol mayo isi sayur dan telur.", 5000, 4, "/images/bakso.jpg"],
      ["Pisang Goreng", "Pisang goreng hangat dengan topping keju.", 7000, 5, "/images/pisang-goreng.jpg"],
      ["Tahu Isi", "Tahu goreng isi sayur, renyah di luar.", 5000, 4, "/images/bakso.jpg"],
      ["Kentang Goreng", "Kentang goreng bumbu balado.", 10000, 6, "/images/pisang-goreng.jpg"],
    ];
    menuD.forEach((m, i) => insertMenu.run(canteenIds["kantin-d"], catD, m[0], m[1], m[2], m[3], m[4], i + 1));

    const insertBanner = db.prepare(
      "INSERT INTO banners (badge, title, subtitle, image, canteen_id, sort_order) VALUES (?, ?, ?, ?, ?, ?)"
    );
    insertBanner.run("KANTIN A", "Menu Baru!", "Yuk, cobain nasi ayam geprek.", "/images/promo-illustration.png", canteenIds["kantin-a"], 1);
    insertBanner.run("KANTIN B", "Segar & Dingin!", "Es jeruk peras segar, cocok saat siang.", "/images/promo-illustration.png", canteenIds["kantin-b"], 2);
    insertBanner.run("KANTIN C", "Bakso Jumbo", "Kuah gurih, porsi mantap. Buruan cobain!", "/images/promo-illustration.png", canteenIds["kantin-c"], 3);

    const insertTable = db.prepare("INSERT INTO canteen_tables (number, token) VALUES (?, ?)");
    for (let n = 1; n <= 10; n++) {
      insertTable.run(String(n), `${randomToken(8)}`);
    }
  }

  const tableCount = (db.prepare("SELECT COUNT(*) AS n FROM canteen_tables").get() as { n: number }).n;
  if (tableCount === 0) {
    const insertTable = db.prepare("INSERT INTO canteen_tables (number, token) VALUES (?, ?)");
    for (let n = 1; n <= 10; n++) {
      insertTable.run(String(n), `${randomToken(8)}`);
    }
  }

  const simulationDefault = ["0", "false", "off", "no"].includes(String(process.env.PAYMENT_SIMULATION || "").toLowerCase()) ? "0" : "1";
  const settings: Array<[string, string]> = [
    ["qris_image", ""],
    ["qris_payload", "SUKANTIN-DEMO-QRIS-STATIC"],
    ["qris_merchant", "SUKAntin Demo"],
    ["va_number", "8808 1234 5678 0017"],
    ["va_bank", "Bank SUKPay • a.n. SUKAntin"],
    ["simulation_enabled", simulationDefault],
  ];
  const insertSetting = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)");
  for (const s of settings) insertSetting.run(...s);

  const adminCount = (db.prepare("SELECT COUNT(*) AS n FROM admins").get() as { n: number }).n;
  if (adminCount === 0) {
    const email = process.env.ADMIN_EMAIL || "admin@sukantin.local";
    const password = process.env.ADMIN_PASSWORD || "admin123";
    db.prepare("INSERT INTO admins (email, password_hash) VALUES (?, ?)").run(email.toLowerCase(), hashPassword(password));
  }
}

/* ----------------------------- Settings ----------------------------- */

export function getSettings(): Record<string, string> {
  const rows = getDb().prepare("SELECT key, value FROM settings").all() as Array<{ key: string; value: string }>;
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export function setSetting(key: string, value: string) {
  getDb()
    .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, value);
}

/* ----------------------------- Public data ----------------------------- */

export function getCanteens(): Canteen[] {
  const db = getDb();
  const canteens = db.prepare("SELECT * FROM canteens WHERE is_active = 1 ORDER BY sort_order, id").all() as Canteen[];
  for (const c of canteens) {
    c.categories = db
      .prepare("SELECT * FROM categories WHERE canteen_id = ? ORDER BY sort_order, id")
      .all(c.id) as Category[];
    c.preview = db
      .prepare(
        "SELECT m.*, cat.name AS category_name FROM menus m LEFT JOIN categories cat ON cat.id = m.category_id WHERE m.canteen_id = ? AND m.is_available = 1 ORDER BY m.sort_order, m.id LIMIT 2"
      )
      .all(c.id) as MenuItem[];
    c.menu_count = (
      db.prepare("SELECT COUNT(*) AS n FROM menus WHERE canteen_id = ? AND is_available = 1").get(c.id) as { n: number }
    ).n;
  }
  return canteens;
}

export function getAllCanteensAdmin(): Canteen[] {
  return getDb().prepare("SELECT * FROM canteens ORDER BY sort_order, id").all() as Canteen[];
}

export function getBanners(activeOnly = true): Banner[] {
  const sql = `SELECT b.*, c.slug AS canteen_slug FROM banners b LEFT JOIN canteens c ON c.id = b.canteen_id
    ${activeOnly ? "WHERE b.is_active = 1" : ""} ORDER BY b.sort_order, b.id`;
  return getDb().prepare(sql).all() as Banner[];
}

export function getHomeData() {
  return { banners: getBanners(true), canteens: getCanteens() };
}

export function getCanteenBySlug(slug: string) {
  const db = getDb();
  const canteen = db.prepare("SELECT * FROM canteens WHERE slug = ?").get(slug) as Canteen | undefined;
  if (!canteen) return null;
  const categories = db
    .prepare("SELECT * FROM categories WHERE canteen_id = ? ORDER BY sort_order, id")
    .all(canteen.id) as Category[];
  const menus = db
    .prepare("SELECT * FROM menus WHERE canteen_id = ? ORDER BY sort_order, id")
    .all(canteen.id) as MenuItem[];
  return { canteen, categories, menus };
}

export function getMenuCatalog() {
  const canteens = getCanteens();
  return { canteens };
}

export function searchMenus(q: string): MenuItem[] {
  const term = `%${q.trim().toLowerCase()}%`;
  return getDb()
    .prepare(
      `SELECT m.*, c.name AS canteen_name, c.slug AS canteen_slug
       FROM menus m JOIN canteens c ON c.id = m.canteen_id
       WHERE m.is_available = 1 AND c.is_active = 1 AND (lower(m.name) LIKE ? OR lower(m.description) LIKE ? OR lower(c.name) LIKE ?)
       ORDER BY m.sort_order, m.id LIMIT 30`
    )
    .all(term, term, term) as MenuItem[];
}

export function getAdminMenus(): MenuItem[] {
  return getDb()
    .prepare(
      `SELECT m.*, c.name AS canteen_name, c.slug AS canteen_slug, cat.name AS category_name
       FROM menus m JOIN canteens c ON c.id = m.canteen_id
       LEFT JOIN categories cat ON cat.id = m.category_id
       ORDER BY c.sort_order, m.sort_order, m.id`
    )
    .all() as MenuItem[];
}

export function getCategoriesForCanteen(canteenId: number): Category[] {
  return getDb().prepare("SELECT * FROM categories WHERE canteen_id = ? ORDER BY sort_order, id").all(canteenId) as Category[];
}

export function getAllCategories(): Category[] {
  return getDb().prepare("SELECT * FROM categories ORDER BY canteen_id, sort_order, id").all() as Category[];
}

export function getTables(activeOnly = false): TableRow[] {
  return getDb()
    .prepare(
      `SELECT t.id, t.number, t.token, t.is_active
       FROM canteen_tables t
       ${activeOnly ? "WHERE t.is_active = 1" : ""}
       ORDER BY CAST(t.number AS INTEGER), t.id`
    )
    .all() as TableRow[];
}

export function getTableByToken(token: string): TableRow | null {
  const row = getDb()
    .prepare("SELECT id, number, token, is_active FROM canteen_tables WHERE token = ? AND is_active = 1")
    .get(token) as TableRow | undefined;
  return row || null;
}

/* ----------------------------- Orders ----------------------------- */

export function getOrder(id: number): Order | null {
  const db = getDb();
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(id) as Omit<Order, "items" | "bills" | "events"> | undefined;
  if (!order) return null;
  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id").all(id) as OrderItem[];
  const bills = db.prepare("SELECT * FROM order_bills WHERE order_id = ? ORDER BY id").all(id) as OrderBill[];
  const events = db.prepare("SELECT * FROM order_events WHERE order_id = ? ORDER BY id").all(id) as OrderEvent[];
  return { ...order, items, bills, events };
}

export function addOrderEvent(orderId: number, status: string, label: string) {
  getDb().prepare("INSERT INTO order_events (order_id, status, label) VALUES (?, ?, ?)").run(orderId, status, label);
}

function nextQueueNo(canteenId: number): number {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS n FROM order_bills b
       JOIN orders o ON o.id = b.order_id
       WHERE b.canteen_id = ? AND date(o.created_at, 'localtime') = date('now', 'localtime') AND b.queue_no > 0`
    )
    .get(canteenId) as { n: number };
  return row.n + 1;
}

export interface CreateOrderInput {
  tableToken?: string;
  tableId?: number;
  paymentMethod: PaymentMethod;
  items: CartLine[];
}

export function createOrder(input: CreateOrderInput): { order?: Order; error?: string } {
  const db = getDb();
  if (!input.items?.length) return { error: "Keranjang kosong." };
  if (!["qris", "va", "cash"].includes(input.paymentMethod)) return { error: "Metode pembayaran tidak valid." };

  let table: TableRow | null = null;
  if (input.tableToken) table = getTableByToken(input.tableToken);
  else if (input.tableId) {
    table =
      (db
        .prepare("SELECT id, number, token, is_active FROM canteen_tables WHERE id = ? AND is_active = 1")
        .get(input.tableId) as TableRow | undefined) || null;
  }
  if (!table) return { error: "Meja belum dipilih atau tidak valid." };

  const resolved: Array<{
    menu: MenuItem & { canteen_name: string };
    qty: number;
    note: string;
  }> = [];
  for (const line of input.items) {
    const qty = Math.max(1, Math.min(99, Math.floor(Number(line.qty) || 0)));
    const menu = db
      .prepare(
        `SELECT m.*, c.name AS canteen_name, c.is_active AS canteen_active FROM menus m
         JOIN canteens c ON c.id = m.canteen_id WHERE m.id = ? AND m.is_available = 1 AND c.is_active = 1`
      )
      .get(line.menuId) as (MenuItem & { canteen_name: string }) | undefined;
    if (!menu) return { error: "Ada menu yang sudah tidak tersedia. Hapus menu tersebut dari keranjang." };
    resolved.push({ menu, qty, note: String(line.note || "").slice(0, 200) });
  }

  const total = resolved.reduce((sum, r) => sum + r.menu.price * r.qty, 0);
  const byCanteen = new Map<number, { name: string; subtotal: number }>();
  for (const r of resolved) {
    const cur = byCanteen.get(r.menu.canteen_id) || { name: r.menu.canteen_name, subtotal: 0 };
    cur.subtotal += r.menu.price * r.qty;
    byCanteen.set(r.menu.canteen_id, cur);
  }

  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const code = `SUK-${Date.now().toString(36).toUpperCase()}-${randomToken(2).toUpperCase()}`;

  const tx = db.transaction(() => {
    const orderResult = db
      .prepare(
        `INSERT INTO orders (code, table_id, table_number, payment_method, payment_status, status, total, queue_no, created_at, updated_at, payment_expires_at)
         VALUES (?, ?, ?, ?, 'menunggu', 'MENUNGGU_PEMBAYARAN', ?, 0, ?, ?, ?)`
      )
      .run(code, table!.id, table!.number, input.paymentMethod, total, now, now, expiresAt);
    const orderId = Number(orderResult.lastInsertRowid);

    const insertItem = db.prepare(
      `INSERT INTO order_items (order_id, menu_id, canteen_id, canteen_name, name, image, price, qty, note, est_minutes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const r of resolved) {
      insertItem.run(orderId, r.menu.id, r.menu.canteen_id, r.menu.canteen_name, r.menu.name, r.menu.image, r.menu.price, r.qty, r.note, r.menu.est_minutes);
    }

    const insertBill = db.prepare(
      `INSERT INTO order_bills (order_id, canteen_id, canteen_name, queue_no, subtotal, token) VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const [canteenId, info] of byCanteen.entries()) {
      insertBill.run(orderId, canteenId, info.name, nextQueueNo(canteenId), info.subtotal, `PAY-${orderId}-${canteenId}-${randomToken(8)}`);
    }
    addOrderEvent(orderId, "MENUNGGU_PEMBAYARAN", "Pesanan dibuat, menunggu pembayaran.");
    return orderId;
  });

  const orderId = tx();
  return { order: getOrder(orderId)! };
}

export function payOrder(orderId: number): { order?: Order; error?: string } {
  const db = getDb();
  const order = getOrder(orderId);
  if (!order) return { error: "Pesanan tidak ditemukan." };
  if (order.payment_status === "lunas") return { order };
  if (order.payment_method === "qris") {
    const expiresAt = order.payment_expires_at
      ? new Date(order.payment_expires_at).getTime()
      : new Date(order.created_at).getTime() + 15 * 60 * 1000;
    if (Date.now() > expiresAt) return { error: "Pembayaran QRIS kadaluarsa." };
  }
  if (!["MENUNGGU_PEMBAYARAN", "DITERIMA"].includes(order.status)) return { error: "Pesanan tidak bisa dibayar pada status ini." };
  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    db.prepare("UPDATE orders SET payment_status = 'lunas', status = 'DITERIMA', updated_at = ? WHERE id = ?").run(now, orderId);
    db.prepare("UPDATE order_bills SET cash_status = 'lunas', paid_at = COALESCE(paid_at, ?) WHERE order_id = ?").run(now, orderId);
    addOrderEvent(orderId, "DITERIMA", order.payment_method === "cash" ? "Pembayaran tunai lunas. Pesanan diterima kantin." : "Pembayaran berhasil. Pesanan diterima kantin.");
  });
  tx();
  return { order: getOrder(orderId)! };
}

export function refreshQrExpiry(orderId: number): { order?: Order; error?: string } {
  const db = getDb();
  const order = getOrder(orderId);
  if (!order) return { error: "Pesanan tidak ditemukan." };
  if (order.payment_method !== "qris") return { error: "Hanya pembayaran QRIS yang bisa membuat kode baru." };
  if (order.payment_status === "lunas") return { error: "Pesanan sudah lunas." };
  if (order.status === "DIBATALKAN" || order.payment_status === "batal") return { error: "Pesanan sudah dibatalkan." };
  if (order.payment_status === "gagal") return { error: "Pembayaran gagal. Coba lagi dari halaman pembayaran." };
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  db.prepare("UPDATE orders SET payment_expires_at = ?, updated_at = ? WHERE id = ?").run(expiresAt, now, orderId);
  addOrderEvent(orderId, "MENUNGGU_PEMBAYARAN", "Kode QR baru dibuat; masa berlaku 15 menit.");
  return { order: getOrder(orderId)! };
}

export function failOrderPayment(orderId: number): { order?: Order; error?: string } {
  const db = getDb();
  const order = getOrder(orderId);
  if (!order) return { error: "Pesanan tidak ditemukan." };
  if (order.payment_status === "lunas") return { error: "Pesanan sudah lunas." };
  db.prepare("UPDATE orders SET payment_status = 'gagal', updated_at = ? WHERE id = ?").run(new Date().toISOString(), orderId);
  return { order: getOrder(orderId)! };
}

export function cancelUnpaidOrder(orderId: number): { order?: Order; error?: string } {
  const db = getDb();
  const order = getOrder(orderId);
  if (!order) return { error: "Pesanan tidak ditemukan." };
  if (order.payment_status === "lunas") return { error: "Pesanan sudah dibayar dan tidak bisa dibatalkan dari halaman pembayaran." };
  const now = new Date().toISOString();
  db.prepare("UPDATE orders SET payment_status = 'batal', status = 'DIBATALKAN', updated_at = ? WHERE id = ?").run(now, orderId);
  addOrderEvent(orderId, "DIBATALKAN", "Pembayaran dibatalkan oleh pelanggan.");
  return { order: getOrder(orderId)! };
}

export function simulateCashBill(orderId: number, billId: number): { order?: Order; error?: string } {
  const db = getDb();
  const order = getOrder(orderId);
  if (!order) return { error: "Pesanan tidak ditemukan." };
  if (order.payment_method !== "cash") return { error: "Pesanan ini bukan pembayaran tunai." };
  const bill = order.bills.find((b) => b.id === billId);
  if (!bill) return { error: "Tagihan kantin tidak ditemukan." };
  if (order.status === "DIBATALKAN") return { error: "Pesanan sudah dibatalkan." };
  const now = new Date().toISOString();
  const tx = db.transaction(() => {
    if (bill.cash_status !== "lunas") {
      db.prepare("UPDATE order_bills SET cash_status = 'lunas', paid_at = ? WHERE id = ?").run(now, billId);
      addOrderEvent(orderId, "PEMBAYARAN_TUNAI", `Tagihan ${bill.canteen_name} lunas.`);
    }
    const remaining = db.prepare("SELECT COUNT(*) AS n FROM order_bills WHERE order_id = ? AND cash_status != 'lunas'").get(orderId) as { n: number };
    if (remaining.n === 0) {
      if (order.status === "MENUNGGU_PEMBAYARAN") {
        db.prepare("UPDATE orders SET payment_status = 'lunas', status = 'DITERIMA', updated_at = ? WHERE id = ?").run(now, orderId);
        addOrderEvent(orderId, "DITERIMA", "Semua tagihan tunai lunas. Pesanan diterima kantin.");
      } else {
        db.prepare("UPDATE orders SET payment_status = 'lunas', updated_at = ? WHERE id = ?").run(now, orderId);
      }
    } else {
      db.prepare("UPDATE orders SET payment_status = 'menunggu', updated_at = ? WHERE id = ?").run(now, orderId);
    }
  });
  tx();
  return { order: getOrder(orderId)! };
}

export function cashBillByToken(token: string): { order?: Order; bill?: OrderBill; error?: string } {
  const bill = getDb().prepare("SELECT * FROM order_bills WHERE token = ?").get(token) as OrderBill | undefined;
  if (!bill) return { error: "Barcode tidak dikenali." };
  const result = simulateCashBill(bill.order_id, bill.id);
  if (result.error) return result;
  return { order: result.order, bill: result.order?.bills.find((b) => b.id === bill.id) };
}

export function requestCancel(orderId: number): { order?: Order; error?: string } {
  const db = getDb();
  const order = getOrder(orderId);
  if (!order) return { error: "Pesanan tidak ditemukan." };
  if (order.status !== "DITERIMA") return { error: "Pembatalan hanya dapat dilakukan saat status pesanan Diterima." };
  if (order.cancel_state === "requested") return { order };
  db.prepare("UPDATE orders SET cancel_state = 'requested', updated_at = ? WHERE id = ?").run(new Date().toISOString(), orderId);
  addOrderEvent(orderId, "PEMBATALAN_DIMINTA", "Pelanggan meminta pembatalan pesanan.");
  return { order: getOrder(orderId)! };
}

export function handleCancel(orderId: number, approve: boolean): { order?: Order; error?: string } {
  const db = getDb();
  const order = getOrder(orderId);
  if (!order) return { error: "Pesanan tidak ditemukan." };
  const now = new Date().toISOString();
  if (approve) {
    db.prepare("UPDATE orders SET status = 'DIBATALKAN', cancel_state = 'approved', updated_at = ? WHERE id = ?").run(now, orderId);
    addOrderEvent(orderId, "DIBATALKAN", "Pembatalan disetujui kantin.");
  } else {
    db.prepare("UPDATE orders SET cancel_state = 'rejected', updated_at = ? WHERE id = ?").run(now, orderId);
    addOrderEvent(orderId, "PEMBATALAN_DITOLAK", "Pembatalan ditolak kantin. Pesanan tetap diproses.");
  }
  return { order: getOrder(orderId)! };
}

export function setOrderStatus(orderId: number, status: "DIPROSES" | "SIAP"): { order?: Order; error?: string } {
  const db = getDb();
  const order = getOrder(orderId);
  if (!order) return { error: "Pesanan tidak ditemukan." };
  if (!["DITERIMA", "DIPROSES"].includes(order.status)) return { error: "Status pesanan tidak bisa diubah." };
  if (status === "DIPROSES" && order.status !== "DITERIMA") return { error: "Pesanan belum diterima." };
  if (status === "SIAP" && order.status === "SIAP") return { order };
  db.prepare("UPDATE orders SET status = ?, updated_at = ? WHERE id = ?").run(status, new Date().toISOString(), orderId);
  addOrderEvent(orderId, status, status === "DIPROSES" ? "Pesanan sedang diproses kantin." : "Pesanan siap diambil.");
  return { order: getOrder(orderId)! };
}

export function rateOrder(orderId: number, rating: number, note: string): { order?: Order; error?: string } {
  const db = getDb();
  const order = getOrder(orderId);
  if (!order) return { error: "Pesanan tidak ditemukan." };
  if (!["SIAP", "SELESAI"].includes(order.status)) return { error: "Rating bisa diberikan setelah pesanan siap." };
  const stars = Math.max(1, Math.min(5, Math.floor(rating)));
  const now = new Date().toISOString();
  db.prepare("UPDATE orders SET status = 'SELESAI', rating = ?, rating_note = ?, updated_at = ? WHERE id = ?").run(
    stars,
    String(note || "").slice(0, 500),
    now,
    orderId
  );
  addOrderEvent(orderId, "SELESAI", `Pesanan selesai dengan rating ${stars}/5.`);
  return { order: getOrder(orderId)! };
}

export function listOrdersForAdmin(): Order[] {
  const rows = getDb()
    .prepare("SELECT id FROM orders WHERE status != 'MENUNGGU_PEMBAYARAN' AND NOT (status = 'DIBATALKAN' AND payment_status = 'batal') ORDER BY id DESC LIMIT 100")
    .all() as Array<{ id: number }>;
  return rows.map((r) => getOrder(r.id)!).filter(Boolean);
}

export function listCashBills(): Array<OrderBill & { order_code: string; table_number: string; order_status: string }> {
  return getDb()
    .prepare(
      `SELECT b.*, o.code AS order_code, o.table_number AS table_number, o.status AS order_status
       FROM order_bills b JOIN orders o ON o.id = b.order_id
       WHERE o.payment_method = 'cash' AND o.status != 'DIBATALKAN' AND o.payment_status != 'batal'
       ORDER BY (b.cash_status = 'lunas'), b.id DESC LIMIT 100`
    )
    .all() as Array<OrderBill & { order_code: string; table_number: string; order_status: string }>;
}
