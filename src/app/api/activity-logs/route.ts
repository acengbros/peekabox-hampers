import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getOfficialOwnerIds } from "@/lib/auth";
import { Prisma } from "@prisma/client";

export async function GET(req: NextRequest) {
  const current = await getCurrentUser();
  if (!current) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (current.role !== "OWNER") {
    return NextResponse.json(
      { error: "Akses ditolak. Hanya 2 Owner resmi yang dapat melihat Log Aktivitas." },
      { status: 403 }
    );
  }

  const officialOwnerIds = await getOfficialOwnerIds();
  if (!officialOwnerIds.includes(current.id)) {
    return NextResponse.json(
      { error: "Akses ditolak. Akun tidak termasuk 2 Owner resmi." },
      { status: 403 }
    );
  }

  const sp = req.nextUrl.searchParams;
  const roleParam = (sp.get("role") || "ALL").toUpperCase();
  const q = (sp.get("q") || "").trim();
  const page = Math.max(1, Number(sp.get("page") || 1) || 1);
  const limit = Math.min(100, Math.max(10, Number(sp.get("limit") || 30) || 30));
  const skip = (page - 1) * limit;

  const where: Prisma.ActivityLogWhereInput = {};
  if (roleParam === "OWNER" || roleParam === "PACKER") {
    where.actor_role = roleParam;
  }
  if (q) {
    where.OR = [
      { actor_name: { contains: q, mode: "insensitive" } },
      { action: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { entity_id: { contains: q, mode: "insensitive" } },
    ];
  }

  const [logs, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { created_at: "desc" },
      skip,
      take: limit,
    }),
    prisma.activityLog.count({ where }),
  ]);

  return NextResponse.json({
    logs: logs.map((l) => ({
      ...l,
      created_at: l.created_at.toISOString(),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}
