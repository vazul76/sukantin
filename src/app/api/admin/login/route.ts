import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { verifyPassword, signSession } from "@/lib/crypto";
import { ADMIN_COOKIE } from "@/lib/auth";

const attempts = new Map<string, { count: number; until: number }>();

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const a = attempts.get(ip);
  if (a && a.until > now && a.count >= 8) {
    return NextResponse.json({ error: "Terlalu banyak percobaan. Coba lagi sebentar." }, { status: 429 });
  }
  let body: { email?: string; password?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  const admin = getDb().prepare("SELECT * FROM admins WHERE email = ?").get(email) as
    | { id: number; email: string; password_hash: string }
    | undefined;
  if (!admin || !verifyPassword(password, admin.password_hash)) {
    attempts.set(ip, { count: (a && a.until > now ? a.count : 0) + 1, until: now + 5 * 60 * 1000 });
    return NextResponse.json({ error: "Email atau password salah." }, { status: 401 });
  }
  attempts.delete(ip);
  const token = signSession({ sub: admin.id, email: admin.email, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: (process.env.APP_URL || "").startsWith("https"),
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return res;
}
