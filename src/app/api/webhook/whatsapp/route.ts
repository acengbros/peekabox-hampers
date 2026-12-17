import { NextResponse } from "next/server";
import { replyAsPeekaMinWa, sendWaGatewayMessage } from "@/lib/peekamin";

function resolvePublicOrigin(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

async function parseIncomingPayload(request: Request): Promise<Record<string, unknown>> {
  const ct = (request.headers.get("content-type") || "").toLowerCase();

  if (ct.includes("application/json")) {
    try {
      const json = await request.json();
      return json && typeof json === "object" ? (json as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  if (ct.includes("form") || ct.includes("multipart")) {
    try {
      const form = await request.formData();
      return Object.fromEntries(Array.from(form.entries()).map(([k, v]) => [k, String(v)]));
    } catch {
      return {};
    }
  }

  // Fallback untuk header content-type yang tidak standar dari WA gateway
  try {
    const raw = await request.text();
    if (!raw.trim()) return {};
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
    } catch {
      // Lanjut parse sebagai URL-encoded form body
    }
    return Object.fromEntries(new URLSearchParams(raw).entries());
  } catch {
    return {};
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, webhook: "whatsapp-peekamin-ready" });
}

export async function POST(request: Request) {
  try {
    const body = await parseIncomingPayload(request);

    const rawSender = body.sender ?? body.pengirim ?? body.from ?? body.phone ?? "";
    const rawMessage = body.message ?? body.pesan ?? body.text ?? body.body ?? "";

    const sender = typeof rawSender === "string" ? rawSender.trim() : String(rawSender || "").trim();
    const message =
      typeof rawMessage === "string" ? rawMessage.trim() : String(rawMessage || "").trim();

    const isGroup =
      body.isGroup === true ||
      body.isGroup === "true" ||
      sender.includes("@g.us") ||
      sender.includes("status@broadcast") ||
      Boolean(body.member);

    if (isGroup || !sender || !message) {
      return NextResponse.json({
        ok: true,
        status: "ignored",
      });
    }

    console.log("Webhook Fonnte masuk:", { sender, message });

    // 1-3: Await Gemini AI + simpan pesan customer & balasan PeekaMin ke wa_chat_logs
    const result = await replyAsPeekaMinWa({
      senderPhone: sender,
      incomingMessage: message,
      historyLimit: 10,
      originUrl: resolvePublicOrigin(request),
    });

    if (result.disabled || result.paused || !result.reply) {
      return NextResponse.json({
        ok: true,
        status: result.paused ? "paused" : "disabled",
        pausedUntil: result.pausedUntil ?? null,
        sender: result.sender,
        reply: null,
        notice: result.notice,
      });
    }

    // 4: Await kirim balasan ke API Fonnte sebelum endpoint return response
    const gwRes = await sendWaGatewayMessage({
      targetPhone: result.sender,
      message: result.reply,
    });

    return NextResponse.json({
      ok: true,
      status: "replied",
      sender: result.sender,
      reply: result.reply,
      gatewaySent: gwRes.sent,
      gatewayStatus: gwRes.status,
      usedAi: result.usedAi,
      notice: gwRes.notice || result.notice,
    });
  } catch (err) {
    console.error("WA webhook error:", err);
    return NextResponse.json(
      { error: "Gagal memproses webhook WhatsApp." },
      { status: 500 }
    );
  }
}
