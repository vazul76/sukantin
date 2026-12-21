import bwipjs from "bwip-js";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const text = new URL(req.url).searchParams.get("text") || "SUKANTIN";
  try {
    const buf = await bwipjs.toBuffer({
      bcid: "code128",
      text: text.slice(0, 120),
      scale: 3,
      height: 14,
      includetext: false,
      backgroundcolor: "FFFFFF",
      paddingwidth: 8,
      paddingheight: 8,
    });
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
    });
  } catch {
    return Response.json({ error: "Gagal membuat barcode." }, { status: 400 });
  }
}
