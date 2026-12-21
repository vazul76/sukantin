import { getOrder, getSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = getOrder(Number(id));
  if (!order) return Response.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  const settings = getSettings();
  return Response.json({
    order,
    simulation: settings.simulation_enabled === "1",
    qris: {
      image: settings.qris_image,
      payload: settings.qris_payload,
      merchant: settings.qris_merchant,
    },
    va: { number: settings.va_number, bank: settings.va_bank },
  });
}
