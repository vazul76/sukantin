import { getCanteenBySlug } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = getCanteenBySlug(slug);
  if (!data) return Response.json({ error: "Kantin tidak ditemukan" }, { status: 404 });
  return Response.json(data);
}
