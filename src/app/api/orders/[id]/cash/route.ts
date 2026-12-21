import { getSettings, simulateCashBill } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (getSettings().simulation_enabled !== "1") {
    return Response.json({ error: "Mode simulasi dinonaktifkan." }, { status: 403 });
  }
  const { id } = await params;
  let body: { billId?: number } = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
  if (!body.billId) return Response.json({ error: "Tagihan tidak dipilih." }, { status: 400 });
  const result = simulateCashBill(Number(id), Number(body.billId));
  if (result.error) return Response.json({ error: result.error }, { status: 400 });
  return Response.json({ order: result.order });
}
