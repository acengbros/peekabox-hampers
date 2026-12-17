import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  getWaMonitorLogs,
  normalizeWaPhone,
  sendWaGatewayMessage,
  setWaPausedUntil,
  SIMULATOR_PHONE,
} from "@/lib/peekamin";

const MANUAL_TAKEOVER_PAUSE_MS = 60 * 60 * 1000; // 60 menit

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const since = searchParams.get("since") || undefined;

  const data = await getWaMonitorLogs(since);
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      sender_phone?: string;
      message?: string;
    };
    const rawPhone = typeof body.sender_phone === "string" ? body.sender_phone.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!rawPhone || rawPhone === SIMULATOR_PHONE || !message) {
      return NextResponse.json(
        { error: "Nomor tujuan dan isi pesan manual wajib diisi." },
        { status: 400 }
      );
    }

    const targetPhone = normalizeWaPhone(rawPhone);
    const pauseUntilDate = new Date(Date.now() + MANUAL_TAKEOVER_PAUSE_MS);

    const [saved, pausedUntil] = await Promise.all([
      prisma.waChatHistory.create({
        data: {
          sender_phone: targetPhone,
          role: "assistant",
          message,
        },
      }),
      setWaPausedUntil(targetPhone, pauseUntilDate),
    ]);

    const gwRes = await sendWaGatewayMessage({ targetPhone, message });

    return NextResponse.json({
      ok: true,
      item: {
        id: saved.id,
        sender_phone: saved.sender_phone,
        role: "assistant" as const,
        message: saved.message,
        created_at: saved.created_at.toISOString(),
      },
      pausedUntil,
      gatewaySent: gwRes.sent,
      notice: gwRes.notice,
    });
  } catch (err) {
    console.error("Manual WA reply error:", err);
    return NextResponse.json(
      { error: "Gagal mengirim balasan manual WhatsApp." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      sender_phone?: string;
      action?: "pause_1h" | "resume";
    };
    const rawPhone = typeof body.sender_phone === "string" ? body.sender_phone.trim() : "";
    if (!rawPhone || rawPhone === SIMULATOR_PHONE) {
      return NextResponse.json({ error: "Nomor tujuan tidak valid." }, { status: 400 });
    }

    const targetPhone = normalizeWaPhone(rawPhone);
    const nextUntil =
      body.action === "pause_1h" ? new Date(Date.now() + MANUAL_TAKEOVER_PAUSE_MS) : null;
    const pausedUntil = await setWaPausedUntil(targetPhone, nextUntil);

    return NextResponse.json({
      ok: true,
      sender_phone: targetPhone,
      pausedUntil,
    });
  } catch (err) {
    console.error("WA pause toggle error:", err);
    return NextResponse.json(
      { error: "Gagal mengubah status jeda bot PeekaMin." },
      { status: 500 }
    );
  }
}
