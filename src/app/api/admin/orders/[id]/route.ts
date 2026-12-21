import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { getOrder, handleCancel, setOrderStatus } from "@/lib/db";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!getRequestSession(req)) return unauthorized();
  const { id } = await params;
  const orderId = Number(id);
  const b = (await req.json().catch(() => null)) as { action?: string } | null;
  if (!b?.action) return Response.json({ error: "Aksi tidak valid." }, { status: 400 });
  let result: { order?: unknown; error?: string };
  if (b.action === "process") result = setOrderStatus(orderId, "DIPROSES");
  else if (b.action === "ready") result = setOrderStatus(orderId, "SIAP");
  else if (b.action === "approve-cancel") result = handleCancel(orderId, true);
  else if (b.action === "reject-cancel") result = handleCancel(orderId, false);
  else return Response.json({ error: "Aksi tidak dikenal." }, { status: 400 });
  if (result.error) return Response.json({ error: result.error }, { status: 400 });
  return Response.json({ order: getOrder(orderId) });
}
