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
  const ct = request.headers.get("content-type") || "";
  if (ct.includes("application/x-www-form-urlencoded")) {
    const form = await request.formData();
    return Object.fromEntries(Array.from(form.entries()).map(([k, v]) => [k, String(v)]));
  }
  return (await request.json()) as Record<string, unknown>;
}

export async function POST(request: Request) {
  try {
    const payload = await parseIncomingPayload(request);

    // Kompatibel dengan format Fonnte (sender/pengirim + message/pesan), Wablas (phone + message), & generic JSON
    const rawSender =
      payload.sender ?? payload.pengirim ?? payload.phone ?? payload.from ?? "";
    const rawMessage =
      payload.message ?? payload.pesan ?? payload.text ?? payload.body ?? "";

    const senderPhone = typeof rawSender === "string" ? rawSender.trim() : String(rawSender || "").trim();
    const incomingMessage =
      typeof rawMessage === "string" ? rawMessage.trim() : String(rawMessage || "").trim();

    if (!senderPhone || !incomingMessage) {
      return NextResponse.json(
        { error: "Payload wajib berisi sender dan message." },
        { status: 400 }
      );
    }

    // Abaikan pesan grup WA (@g.us) atau status broadcast agar bot tidak spam grup
    if (senderPhone.includes("@g.us") || senderPhone.includes("status@broadcast") || payload.member) {
      return NextResponse.json({
        ok: true,
        status: "ignored_group_or_status",
      });
    }

    const result = await replyAsPeekaMinWa({
      senderPhone,
      incomingMessage,
      historyLimit: 10,
      originUrl: resolvePublicOrigin(request),
    });

    if (result.disabled) {
      return NextResponse.json({
        ok: true,
        status: "disabled",
        sender: result.sender,
        reply: null,
        notice: result.notice,
      });
    }

    const gwRes = result.reply
      ? await sendWaGatewayMessage({
          targetPhone: result.sender,
          message: result.reply,
        })
      : { sent: false, notice: undefined };

    return NextResponse.json({
      ok: true,
      status: "replied",
      sender: result.sender,
      reply: result.reply,
      gatewaySent: gwRes.sent,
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
