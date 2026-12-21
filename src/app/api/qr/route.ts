import QRCode from "qrcode";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const text = new URL(req.url).searchParams.get("text") || "SUKANTIN";
  try {
    const buf = await QRCode.toBuffer(text.slice(0, 1500), {
      type: "png",
      width: 600,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#111111", light: "#ffffff" },
    });
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
    });
  } catch {
    return Response.json({ error: "Gagal membuat QR." }, { status: 400 });
  }
}
