import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const WINDOW_MS = 10 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

function maskName(raw?: string | null): string {
  const clean = (raw || "").trim();
  if (!clean) return "-";
  return clean
    .split(/\s+/)
    .map((part) => (part.length <= 1 ? `${part}*` : `${part[0]}***`))
    .join(" ");
}

function getClientIpHash(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const ua = req.headers.get("user-agent")?.slice(0, 64) || "";
  const raw = forwarded || realIp || `anon:${ua}`;
  return createHash("sha256").update(`track:${raw}`).digest("hex");
}

export async function GET(req: NextRequest) {
  const orderNumber = req.nextUrl.searchParams.get("order")?.trim() || "";
  const last4 = req.nextUrl.searchParams.get("last4")?.trim() || "";

  if (!orderNumber || orderNumber.length < 4 || !/^\d{4}$/.test(last4)) {
    return NextResponse.json(
      {
        error: "Masukkan Nomor Order lengkap dan 4 digit terakhir No. WhatsApp penerima.",
        orders: [],
      },
      { status: 400 }
    );
  }

  const now = new Date();
  const ipHash = getClientIpHash(req);
  const existingLimit = await prisma.trackRateLimit.findUnique({ where: { ip_hash: ipHash } });

  if (existingLimit?.blocked_until && existingLimit.blocked_until > now) {
    const retryAfterSec = Math.ceil((existingLimit.blocked_until.getTime() - now.getTime()) / 1000);
    return NextResponse.json(
      {
        error: "Terlalu banyak percobaan pencarian. Silakan coba lagi dalam beberapa menit.",
        orders: [],
      },
      { status: 429, headers: { "Retry-After": String(retryAfterSec) } }
    );
  }

  if (!existingLimit || now.getTime() - existingLimit.window_start.getTime() > WINDOW_MS) {
    await prisma.trackRateLimit.upsert({
      where: { ip_hash: ipHash },
      create: { ip_hash: ipHash, attempts: 1, window_start: now, blocked_until: null },
      update: { attempts: 1, window_start: now, blocked_until: null },
    });
  } else if (existingLimit.attempts >= MAX_ATTEMPTS) {
    const blockedUntil = new Date(now.getTime() + BLOCK_MS);
    await prisma.trackRateLimit.update({
      where: { ip_hash: ipHash },
      data: { blocked_until: blockedUntil, attempts: existingLimit.attempts + 1 },
    });
    return NextResponse.json(
      {
        error: "Terlalu banyak percobaan pencarian. Coba lagi dalam 15 menit.",
        orders: [],
      },
      { status: 429, headers: { "Retry-After": String(Math.ceil(BLOCK_MS / 1000)) } }
    );
  } else {
    await prisma.trackRateLimit.update({
      where: { ip_hash: ipHash },
      data: { attempts: { increment: 1 } },
    });
  }

  const order = await prisma.order.findFirst({
    where: {
      order_number: { equals: orderNumber, mode: "insensitive" },
    },
    select: {
      id: true,
      order_number: true,
      status: true,
      edition_name_snapshot: true,
      quantity: true,
      use_outer_box: true,
      sender_name: true,
      recipient_name: true,
      recipient_phone: true,
      courier: true,
      tracking_number: true,
      deadline_at: true,
      created_at: true,
      assembled_at: true,
      claimed_at: true,
      packed_at: true,
      shipped_at: true,
    },
  });

  const phoneDigits = (order?.recipient_phone || "").replace(/[^\d]/g, "");
  if (!order || phoneDigits.length < 4 || phoneDigits.slice(-4) !== last4) {
    return NextResponse.json({
      orders: [],
      message: "Pesanan tidak ditemukan atau 4 digit terakhir No. WA tidak cocok.",
    });
  }

  return NextResponse.json({
    orders: [
      {
        id: order.id,
        order_number: order.order_number,
        status: order.status,
        edition_name_snapshot: order.edition_name_snapshot,
        quantity: order.quantity,
        use_outer_box: order.use_outer_box,
        sender_label: maskName(order.sender_name),
        recipient_label: maskName(order.recipient_name),
        courier: order.courier,
        tracking_number: order.tracking_number,
        deadline_at: order.deadline_at ? order.deadline_at.toISOString() : null,
        created_at: order.created_at.toISOString(),
        assembled_at: order.assembled_at ? order.assembled_at.toISOString() : null,
        claimed_at: order.claimed_at ? order.claimed_at.toISOString() : null,
        packed_at: order.packed_at ? order.packed_at.toISOString() : null,
        shipped_at: order.shipped_at ? order.shipped_at.toISOString() : null,
      },
    ],
  });
}
