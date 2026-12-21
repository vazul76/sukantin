import { failOrderPayment, getSettings, payOrder, refreshQrExpiry } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (getSettings().simulation_enabled !== "1") {
    return Response.json({ error: "Mode simulasi dinonaktifkan." }, { status: 403 });
  }
  const { id } = await params;
  const orderId = Number(id);
  let body: { action?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  if (body.action === "new-qr") {
    const result = refreshQrExpiry(orderId);
    if (result.error) return Response.json({ error: result.error }, { status: 400 });
    return Response.json({ order: result.order });
  }
  if (body.action === "fail") {
    const result = failOrderPayment(orderId);
    if (result.error) return Response.json({ error: result.error }, { status: 400 });
    return Response.json({ order: result.order });
  }
  const result = payOrder(orderId);
  if (result.error) return Response.json({ error: result.error }, { status: 400 });
  return Response.json({ order: result.order });
}
