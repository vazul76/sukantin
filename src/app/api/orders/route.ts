import { createOrder, getOrder, getSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const idsParam = new URL(req.url).searchParams.get("ids") || "";
  const ids = idsParam
    .split(",")
    .map((x) => Number(x))
    .filter((x) => Number.isInteger(x) && x > 0)
    .slice(0, 40);
  const orders = ids.map((id) => getOrder(id)).filter(Boolean);
  return Response.json({ orders });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const settings = getSettings();
    const result = createOrder({
      tableToken: body.tableToken,
      tableId: body.tableId,
      paymentMethod: body.paymentMethod,
      items: body.items,
    });
    if (result.error) return Response.json({ error: result.error }, { status: 400 });
    return Response.json({ order: result.order, simulation: settings.simulation_enabled === "1" }, { status: 201 });
  } catch (err) {
    console.error("POST /api/orders failed:", err);
    return Response.json({ error: "Permintaan tidak valid." }, { status: 400 });
  }
}
