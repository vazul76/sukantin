import { getSettings, setOrderStatus } from "@/lib/db";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (getSettings().simulation_enabled !== "1") {
    return Response.json({ error: "Mode simulasi dinonaktifkan." }, { status: 403 });
  }
  const { id } = await params;
  const result = setOrderStatus(Number(id), "SIAP");
  if (result.error) return Response.json({ error: result.error }, { status: 400 });
  return Response.json({ order: result.order });
}
