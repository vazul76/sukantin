import { searchMenus } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") || "";
  return Response.json({ q, results: q.trim() ? searchMenus(q) : [] });
}
