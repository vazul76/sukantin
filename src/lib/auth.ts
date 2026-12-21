import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { verifySession } from "./crypto";

export const ADMIN_COOKIE = "sukantin_admin";

export type AdminSession = { sub: number; email: string; exp: number };

export async function getServerSession(): Promise<AdminSession | null> {
  const store = await cookies();
  return verifySession(store.get(ADMIN_COOKIE)?.value);
}

export function getRequestSession(req: NextRequest): AdminSession | null {
  return verifySession(req.cookies.get(ADMIN_COOKIE)?.value);
}

export function unauthorized() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}
