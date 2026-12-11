import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    const ids = Array.isArray(body.ids)
      ? body.ids.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];

    if (ids.length === 0) {
      return NextResponse.json({ error: "Daftar ID order kosong." }, { status: 400 });
    }

    const result = await prisma.order.updateMany({
      where: { id: { in: ids } },
      data: { is_printed: true },
    });

    return NextResponse.json({ ok: true, updatedCount: result.count });
  } catch {
    return NextResponse.json({ error: "Gagal menandai status cetak." }, { status: 400 });
  }
}
