import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getOfficialOwnerIds, hashPassword, verifyPassword } from "@/lib/auth";
import { logActivity } from "@/lib/activity-log";
import { UserRole } from "@prisma/client";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (current.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat mengedit akun." }, { status: 403 });
  }

  const officialOwnerIds = await getOfficialOwnerIds();
  if (!officialOwnerIds.includes(current.id)) {
    return NextResponse.json(
      { error: "Akses ditolak. Akun Anda tidak termasuk dalam 2 Owner resmi." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    if (id === current.id && body.is_active === false) {
      return NextResponse.json(
        { error: "Tidak dapat menonaktifkan akun Anda sendiri yang sedang login." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
    }

    if (body.role === "OWNER" && existing.role !== UserRole.OWNER) {
      return NextResponse.json(
        { error: "Tidak diperbolehkan menaikkan role menjadi Owner (maksimal 2 Owner resmi)." },
        { status: 403 }
      );
    }

    let nextUsername: string | undefined;
    if (body.username !== undefined) {
      const cleaned = String(body.username)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_.-]/g, "");
      if (cleaned.length < 3) {
        return NextResponse.json(
          { error: "Username minimal 3 karakter (huruf kecil, angka, titik, _, -)." },
          { status: 400 }
        );
      }
      if (cleaned !== existing.username) {
        const conflict = await prisma.user.findUnique({
          where: { username: cleaned },
          select: { id: true },
        });
        if (conflict) {
          return NextResponse.json(
            { error: "Username sudah digunakan akun lain." },
            { status: 400 }
          );
        }
        nextUsername = cleaned;
      }
    }

    const nextFullName =
      body.full_name !== undefined ? String(body.full_name).trim() : undefined;
    if (nextFullName !== undefined && !nextFullName) {
      return NextResponse.json({ error: "Nama lengkap tidak boleh kosong." }, { status: 400 });
    }

    const newPassword = body.password !== undefined ? String(body.password) : "";
    if (newPassword.length > 0 && newPassword.length < 4) {
      return NextResponse.json(
        { error: "Password baru minimal 4 karakter." },
        { status: 400 }
      );
    }

    const sensitiveChange = Boolean(nextUsername || newPassword.length > 0);
    if (body.require_current_password === true && sensitiveChange) {
      const currentPass = String(body.current_password || "");
      if (!currentPass || !verifyPassword(currentPass, existing.password_hash)) {
        return NextResponse.json(
          { error: "Password saat ini tidak cocok." },
          { status: 400 }
        );
      }
    }

    let nextExpiresAt: Date | undefined;
    if (existing.role === UserRole.PACKER) {
      if (body.expires_at) {
        const parsed = new Date(String(body.expires_at));
        if (Number.isNaN(parsed.getTime())) {
          return NextResponse.json({ error: "Format tanggal kadaluwarsa tidak valid." }, { status: 400 });
        }
        nextExpiresAt = parsed;
      } else if (body.extend_hours !== undefined) {
        const hrs = Number(body.extend_hours);
        if (!Number.isFinite(hrs) || hrs <= 0) {
          return NextResponse.json({ error: "Durasi perpanjangan tidak valid." }, { status: 400 });
        }
        const base =
          existing.expires_at && existing.expires_at > new Date()
            ? existing.expires_at.getTime()
            : Date.now();
        nextExpiresAt = new Date(base + hrs * 60 * 60 * 1000);
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        username: nextUsername,
        full_name: nextFullName,
        is_active: body.is_active !== undefined ? Boolean(body.is_active) : undefined,
        expires_at: nextExpiresAt,
        ...(newPassword.length >= 4 ? { password_hash: hashPassword(newPassword) } : {}),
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

    const action =
      body.is_active === false
        ? "DISABLE_PACKER"
        : body.is_active === true
          ? "ENABLE_PACKER"
          : nextExpiresAt
            ? "EXTEND_PACKER"
            : "UPDATE_ACCOUNT";

    const description =
      action === "DISABLE_PACKER"
        ? `Menonaktifkan akun @${updated.username} (${updated.full_name}).`
        : action === "ENABLE_PACKER"
          ? `Mengaktifkan kembali akun @${updated.username} (${updated.full_name}).`
          : action === "EXTEND_PACKER" && nextExpiresAt
            ? `Memperpanjang masa aktif @${updated.username} s/d ${nextExpiresAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}.`
            : `Memperbarui profil/kredensial akun @${updated.username} (${updated.full_name}).`;

    await logActivity({
      actorId: current.id,
      actorName: current.full_name,
      actorRole: current.role,
      action,
      entityType: "USER",
      entityId: updated.id,
      description,
    });

    return NextResponse.json({ user: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memperbarui akun.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (current.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat menghapus akun." }, { status: 403 });
  }

  const officialOwnerIds = await getOfficialOwnerIds();
  if (!officialOwnerIds.includes(current.id)) {
    return NextResponse.json(
      { error: "Akses ditolak. Akun Anda tidak termasuk dalam 2 Owner resmi." },
      { status: 403 }
    );
  }

  if (id === current.id) {
    return NextResponse.json(
      { error: "Tidak dapat menghapus akun Anda sendiri yang sedang login." },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  }

  if (target.role === UserRole.OWNER && !target.is_flagged && officialOwnerIds.includes(target.id)) {
    return NextResponse.json(
      { error: "Akun Owner resmi tidak dapat dihapus dari sini." },
      { status: 403 }
    );
  }

  await prisma.user.delete({ where: { id } });
  await logActivity({
    actorId: current.id,
    actorName: current.full_name,
    actorRole: current.role,
    action: "DELETE_PACKER",
    entityType: "USER",
    entityId: id,
    description: `Menghapus / mencabut akses akun @${target.username} (${target.full_name}).`,
  });
  return NextResponse.json({ deleted: true });
}
