import { rateOrder } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let body: { rating?: number; note?: string } = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  const result = rateOrder(Number(id), Number(body.rating), String(body.note || ""));
  if (result.error) return Response.json({ error: result.error }, { status: 400 });
  return Response.json({ order: result.order });
}
