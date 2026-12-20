import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getOfficialOwnerIds, hashPassword } from "@/lib/auth";
import { logActivity } from "@/lib/activity-log";
import { UserRole } from "@prisma/client";

export async function GET() {
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (current.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat mengelola akun." }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      username: true,
      full_name: true,
      role: true,
      is_active: true,
      expires_at: true,
      created_by: true,
      is_flagged: true,
      flag_reason: true,
      created_at: true,
      _count: { select: { packed_orders: true } },
    },
    orderBy: [{ is_flagged: "desc" }, { role: "asc" }, { created_at: "asc" }],
  });

  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (current.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat membuat akun." }, { status: 403 });
  }

  // Verifikasi ketat: hanya 2 akun Owner resmi yang boleh membuat akun Packer
  const officialOwnerIds = await getOfficialOwnerIds();
  if (!officialOwnerIds.includes(current.id)) {
    return NextResponse.json(
      { error: "Akses ditolak. Akun Anda tidak termasuk dalam 2 Owner resmi." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();

    // Blokir total pembuatan akun OWNER baru via API
    if (body.role === "OWNER") {
      return NextResponse.json(
        { error: "Pembuatan akun Owner baru diblokir. Maksimal 2 akun Owner resmi." },
        { status: 403 }
      );
    }

    const username = String(body.username || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, "");
    const password = String(body.password || "");
    const full_name = String(body.full_name || "").trim();

    if (username.length < 3 || password.length < 4 || !full_name) {
      return NextResponse.json(
        { error: "Username (min 3 karakter), Nama Lengkap, dan Password (min 4 karakter) wajib diisi." },
        { status: 400 }
      );
    }

    // Hitung masa aktif Packer (wajib ada & di masa depan)
    let expiresAt: Date | null = null;
    if (body.expires_at) {
      const parsed = new Date(String(body.expires_at));
      if (!Number.isNaN(parsed.getTime())) {
        expiresAt = parsed;
      }
    } else if (body.duration_hours !== undefined) {
      const hrs = Number(body.duration_hours);
      if (Number.isFinite(hrs) && hrs > 0) {
        expiresAt = new Date(Date.now() + hrs * 60 * 60 * 1000);
      }
    }

    if (!expiresAt || expiresAt <= new Date()) {
      return NextResponse.json(
        { error: "Masa aktif (expires_at) akun Packer wajib dipilih dan lebih dari waktu sekarang." },
        { status: 400 }
      );
    }

    const created = await prisma.user.create({
      data: {
        username,
        password_hash: hashPassword(password),
        full_name,
        role: UserRole.PACKER,
        is_active: true,
        expires_at: expiresAt,
        created_by: current.id,
        is_flagged: false,
        flag_reason: null,
      },
      select: {
        id: true,
        username: true,
        full_name: true,
        role: true,
        is_active: true,
        expires_at: true,
        created_by: true,
        is_flagged: true,
        flag_reason: true,
        created_at: true,
      },
    });

    await logActivity({
      actorId: current.id,
      actorName: current.full_name,
      actorRole: current.role,
      action: "CREATE_PACKER",
      entityType: "USER",
      entityId: created.id,
      description: `Membuat akun Packer @${created.username} (${created.full_name}) aktif s/d ${expiresAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}.`,
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Username sudah digunakan atau data tidak valid.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
