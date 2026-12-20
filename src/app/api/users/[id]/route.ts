import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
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

    const updated = await prisma.user.update({
      where: { id },
      data: {
        username: nextUsername,
        full_name: nextFullName,
        role:
          body.role === "OWNER"
            ? UserRole.OWNER
            : body.role === "PACKER"
              ? UserRole.PACKER
              : undefined,
        is_active: body.is_active !== undefined ? Boolean(body.is_active) : undefined,
        ...(newPassword.length >= 4 ? { password_hash: hashPassword(newPassword) } : {}),
      },
      select: {
        id: true,
        username: true,
        full_name: true,
        role: true,
        is_active: true,
        created_at: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memperbarui akun.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
