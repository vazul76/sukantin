import { getHomeData } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ ok: true, time: new Date().toISOString(), canteens: getHomeData().canteens.length });
}
