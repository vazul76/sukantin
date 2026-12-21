#!/usr/bin/env node
/*
 * Backup SQLite secara online (konsisten walau aplikasi sedang berjalan).
 * Pemakaian: node scripts/backup-db.cjs <database-sumber> <tujuan-backup>
 */
const Database = require("better-sqlite3");

const [src, dest] = process.argv.slice(2);
if (!src || !dest) {
  console.error("Pemakaian: node scripts/backup-db.cjs <sumber.db> <tujuan.db>");
  process.exit(1);
}

(async () => {
  const db = new Database(src, { fileMustExist: true });
  try {
    await db.backup(dest);
  } finally {
    db.close();
  }
})().catch((err) => {
  console.error("Backup database gagal:", err.message);
  process.exit(1);
});
