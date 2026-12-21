#!/usr/bin/env node
/*
 * Membuat / memperbarui password admin.
 * Pemakaian:
 *   node scripts/set-admin-password.cjs [email] [password]
 * Jika argumen tidak diberikan, memakai env ADMIN_EMAIL dan ADMIN_PASSWORD.
 * Format hash mengikuti src/lib/crypto.ts (scrypt salt:hash).
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const Database = require("better-sqlite3");

const email = String(process.argv[2] || process.env.ADMIN_EMAIL || "admin@sukantin.local").trim().toLowerCase();
const password = String(process.argv[3] || process.env.ADMIN_PASSWORD || "");

if (!email || !email.includes("@")) {
  console.error("Email admin tidak valid.");
  process.exit(1);
}
if (password.length < 8) {
  console.error("Password minimal 8 karakter.");
  process.exit(1);
}

const dataDir = process.env.DATA_DIR || "/data";
const dbPath = path.join(dataDir, "sukantin.db");
if (!fs.existsSync(dbPath)) {
  console.error(`Database belum ada di ${dbPath}. Jalankan aplikasi terlebih dahulu.`);
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString("hex");
const hash = crypto.scryptSync(password, salt, 64).toString("hex");
const stored = `${salt}:${hash}`;

const db = new Database(dbPath);
try {
  db.pragma("journal_mode = WAL");
  const existing = db.prepare("SELECT id FROM admins WHERE email = ?").get(email);
  if (existing) {
    db.prepare("UPDATE admins SET password_hash = ? WHERE id = ?").run(stored, existing.id);
    console.log(`Password admin ${email} berhasil diperbarui.`);
  } else {
    db.prepare("INSERT INTO admins (email, password_hash) VALUES (?, ?)").run(email, stored);
    console.log(`Admin baru ${email} berhasil dibuat.`);
  }
} finally {
  db.close();
}
