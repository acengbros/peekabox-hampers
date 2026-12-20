import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity-log";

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

    await logActivity({
      actorId: user.id,
      actorName: user.full_name,
      actorRole: user.role,
      action: "PRINT_LABEL",
      entityType: "ORDER",
      entityId: ids.slice(0, 5).join(","),
      description: `Menandai cetak label/resi untuk ${result.count} pesanan.`,
    });

    return NextResponse.json({ ok: true, updatedCount: result.count });
  } catch {
    return NextResponse.json({ error: "Gagal menandai status cetak." }, { status: 400 });
  }
}
