import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  evaluateUserAccess,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { username } });
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const access = await evaluateUserAccess(user.id);
    if (!access.ok) {
      return NextResponse.json(
        { error: access.message, code: access.reason },
        { status: 403 }
      );
    }

    const token = createSessionToken(access.user.id);
    const res = NextResponse.json({ user: access.user });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 14,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Gagal memproses login." }, { status: 400 });
  }
}
