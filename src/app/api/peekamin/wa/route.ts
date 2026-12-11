import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  DEFAULT_WA_STORE_INFO,
  normalizeWaPhone,
  replyAsPeekaMinWa,
  SETTING_WA_ENABLED,
  SETTING_WA_GATEWAY_TOKEN,
  SETTING_WA_GATEWAY_URL,
  SETTING_WA_STORE_INFO,
  SIMULATOR_PHONE,
} from "@/lib/peekamin";

function resolvePublicOrigin(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const phone = normalizeWaPhone(searchParams.get("phone") || SIMULATOR_PHONE);

  const [messages, settingsRows] = await Promise.all([
    prisma.waChatHistory.findMany({
      where: { sender_phone: phone },
      orderBy: { created_at: "asc" },
      take: 40,
    }),
    prisma.appSetting.findMany({
      where: { key: { in: [SETTING_WA_ENABLED, SETTING_WA_STORE_INFO] } },
    }),
  ]);

  const map = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));

  return NextResponse.json({
    phone,
    waEnabled: map[SETTING_WA_ENABLED] !== "false",
    storeInfo: map[SETTING_WA_STORE_INFO] ?? DEFAULT_WA_STORE_INFO,
    messages: messages.map((m) => ({
      id: m.id,
      role: m.role,
      message: m.message,
      created_at: m.created_at.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      action?: "save_settings" | "simulate";
      waEnabled?: boolean;
      storeInfo?: string;
      waGatewayUrl?: string;
      waGatewayToken?: string;
      message?: string;
      phone?: string;
    };

    if (body.action === "save_settings") {
      const enabledVal = body.waEnabled ? "true" : "false";
      const infoVal = (body.storeInfo || "").trim() || DEFAULT_WA_STORE_INFO;
      const gwUrlVal = (body.waGatewayUrl || "").trim();
      const gwTokenVal = (body.waGatewayToken || "").trim();

      const ops = [
        prisma.appSetting.upsert({
          where: { key: SETTING_WA_ENABLED },
          update: { value: enabledVal },
          create: { key: SETTING_WA_ENABLED, value: enabledVal },
        }),
        prisma.appSetting.upsert({
          where: { key: SETTING_WA_STORE_INFO },
          update: { value: infoVal },
          create: { key: SETTING_WA_STORE_INFO, value: infoVal },
        }),
        prisma.appSetting.upsert({
          where: { key: SETTING_WA_GATEWAY_URL },
          update: { value: gwUrlVal },
          create: { key: SETTING_WA_GATEWAY_URL, value: gwUrlVal },
        }),
      ];

      if (typeof body.waGatewayToken === "string") {
        ops.push(
          prisma.appSetting.upsert({
            where: { key: SETTING_WA_GATEWAY_TOKEN },
            update: { value: gwTokenVal },
            create: { key: SETTING_WA_GATEWAY_TOKEN, value: gwTokenVal },
          })
        );
      }

      await prisma.$transaction(ops);

      return NextResponse.json({
        ok: true,
        waEnabled: body.waEnabled !== false,
        storeInfo: infoVal,
        waGatewayUrl: gwUrlVal,
      });
    }

    const incomingMessage = typeof body.message === "string" ? body.message.trim() : "";
    if (!incomingMessage) {
      return NextResponse.json({ error: "Pesan simulator tidak boleh kosong." }, { status: 400 });
    }

    const senderPhone = normalizeWaPhone(body.phone || SIMULATOR_PHONE);
    const result = await replyAsPeekaMinWa({
      senderPhone,
      incomingMessage,
      historyLimit: 10,
      forceEnabled: true, // Simulator tetap bisa dicoba Owner meski auto-reply live di-pause
      originUrl: resolvePublicOrigin(request),
    });

    const messages = await prisma.waChatHistory.findMany({
      where: { sender_phone: senderPhone },
      orderBy: { created_at: "asc" },
      take: 40,
    });

    return NextResponse.json({
      reply: result.reply,
      usedAi: result.usedAi,
      notice: result.notice,
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        message: m.message,
        created_at: m.created_at.toISOString(),
      })),
    });
  } catch (err) {
    console.error("PeekaMin WA API error:", err);
    return NextResponse.json(
      { error: "Gagal memproses permintaan Admin WA PeekaMin." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const phone = normalizeWaPhone(searchParams.get("phone") || SIMULATOR_PHONE);

  await prisma.waChatHistory.deleteMany({
    where: { sender_phone: phone },
  });

  return NextResponse.json({ ok: true });
}
