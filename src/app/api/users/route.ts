import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hashPassword } from "@/lib/auth";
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
      created_at: true,
      _count: { select: { packed_orders: true } },
    },
    orderBy: [{ role: "asc" }, { created_at: "asc" }],
  });

  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (current.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat membuat akun." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const username = String(body.username || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, "");
    const password = String(body.password || "");
    const full_name = String(body.full_name || "").trim();
    const role = body.role === "OWNER" ? UserRole.OWNER : UserRole.PACKER;

    if (!username || password.length < 4 || !full_name) {
      return NextResponse.json(
        { error: "Username, Nama Lengkap, dan Password (min 4 karakter) wajib diisi." },
        { status: 400 }
      );
    }

    const created = await prisma.user.create({
      data: {
        username,
        password_hash: hashPassword(password),
        full_name,
        role,
        is_active: true,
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

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Username sudah digunakan atau data tidak valid.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
