import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hashPassword } from "@/lib/auth";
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

    const updated = await prisma.user.update({
      where: { id },
      data: {
        full_name: body.full_name !== undefined ? String(body.full_name).trim() : undefined,
        role:
          body.role === "OWNER"
            ? UserRole.OWNER
            : body.role === "PACKER"
              ? UserRole.PACKER
              : undefined,
        is_active: body.is_active !== undefined ? Boolean(body.is_active) : undefined,
        ...(body.password && String(body.password).length >= 4
          ? { password_hash: hashPassword(String(body.password)) }
          : {}),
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
