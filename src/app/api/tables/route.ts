import { getTableByToken, getTables } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (token) {
    const table = getTableByToken(token);
    if (!table) return Response.json({ error: "QR meja tidak dikenali." }, { status: 404 });
    return Response.json({ table });
  }
  return Response.json({ tables: getTables(true) });
}
