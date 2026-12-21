import { getHomeData } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(getHomeData());
}
