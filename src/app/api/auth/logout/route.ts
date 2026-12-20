import { NextRequest, NextResponse } from "next/server";
import { parseSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity-log";

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const parsed = token ? parseSessionToken(token) : null;
    if (parsed) {
      const user = await prisma.user.findUnique({
        where: { id: parsed.userId },
        select: { id: true, username: true, full_name: true, role: true },
      });
      if (user) {
        await logActivity({
          actorId: user.id,
          actorName: user.full_name,
          actorRole: user.role,
          action: "LOGOUT",
          entityType: "AUTH",
          entityId: user.id,
          description: `Logout dari sistem (@${user.username}).`,
        });
      }
    }
  } catch {
    // Abaikan error saat logout
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 0,
  });
  return res;
}
