import { NextRequest } from "next/server";
import { getRequestSession, unauthorized } from "@/lib/auth";
import { cashBillByToken, getOrder, listCashBills } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  return Response.json({ bills: listCashBills() });
}

export async function POST(req: NextRequest) {
  if (!getRequestSession(req)) return unauthorized();
  const b = (await req.json().catch(() => null)) as { token?: string } | null;
  const token = String(b?.token || "").trim();
  if (!token) return Response.json({ error: "Token barcode kosong." }, { status: 400 });
  const result = cashBillByToken(token);
  if (result.error) return Response.json({ error: result.error }, { status: 404 });
  return Response.json({ bill: result.bill, order: getOrder(result.bill!.order_id) });
}
