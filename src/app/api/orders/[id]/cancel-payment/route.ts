import { cancelUnpaidOrder } from "@/lib/db";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = cancelUnpaidOrder(Number(id));
  if (result.error) return Response.json({ error: result.error }, { status: 400 });
  return Response.json({ order: result.order });
}
