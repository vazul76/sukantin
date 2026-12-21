import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { listOrdersForAdmin } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  const orders = listOrdersForAdmin();
  const summary = {
    total: orders.length,
    diterima: orders.filter((o) => o.status === "DITERIMA").length,
    diproses: orders.filter((o) => o.status === "DIPROSES").length,
    siap: orders.filter((o) => o.status === "SIAP").length,
    selesai: orders.filter((o) => o.status === "SELESAI").length,
    cancelRequested: orders.filter((o) => o.cancel_state === "requested" && o.status !== "DIBATALKAN").length,
    revenue: orders.filter((o) => o.status !== "DIBATALKAN").reduce((s, o) => s + o.total, 0),
  };
  return Response.json({ orders, summary });
}
