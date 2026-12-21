import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { getSettings, setSetting } from "@/lib/db";

export const dynamic = "force-dynamic";

const ALLOWED = ["qris_image", "qris_payload", "qris_merchant", "va_number", "va_bank", "simulation_enabled"] as const;

export async function GET(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  return Response.json({ settings: getSettings() });
}

export async function PUT(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return Response.json({ error: "Data tidak valid." }, { status: 400 });
  for (const key of ALLOWED) {
    if (b[key] !== undefined) {
      let value = String(b[key]).slice(0, 1000);
      if (key === "simulation_enabled") value = value === "1" || value === "true" ? "1" : "0";
      setSetting(key, value);
    }
  }
  return Response.json({ ok: true, settings: getSettings() });
}
