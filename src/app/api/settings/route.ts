import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentRole, isOwner } from "@/lib/rbac";

export async function GET() {
  const rows = await prisma.appSetting.findMany();
  const settings: Record<string, string> = {};
  for (const r of rows) {
    settings[r.key] = r.value;
  }
  return NextResponse.json({ settings });
}

export async function PATCH(req: NextRequest) {
  const role = await getCurrentRole();
  if (!isOwner(role)) {
    return NextResponse.json({ error: "Hanya Owner yang dapat mengubah pengaturan." }, { status: 403 });
  }

  const body = await req.json();
  const entries = Object.entries(body) as [string, unknown][];
  for (const [key, val] of entries) {
    if (typeof val === "string" || typeof val === "number") {
      await prisma.appSetting.upsert({
        where: { key },
        update: { value: String(val) },
        create: { key, value: String(val) },
      });
    }
  }
  return NextResponse.json({ ok: true });
}
