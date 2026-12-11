import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentRole, isOwner } from "@/lib/rbac";

export async function GET() {
  const role = await getCurrentRole();
  const owner = isOwner(role);

  const assets = await prisma.capexAsset.findMany({
    orderBy: { created_at: "desc" },
  });

  return NextResponse.json({
    assets: assets.map((a) => ({
      ...a,
      purchase_price: owner ? a.purchase_price : null,
    })),
    role,
  });
}

export async function POST(req: NextRequest) {
  const role = await getCurrentRole();
  if (!isOwner(role)) {
    return NextResponse.json({ error: "Hanya Owner yang dapat menambah aset kerja." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const created = await prisma.capexAsset.create({
      data: {
        asset_code: String(body.asset_code || `CPX-${Date.now().toString().slice(-4)}`)
          .trim()
          .toUpperCase(),
        name: String(body.name || "").trim(),
        quantity: Math.max(1, Number(body.quantity || 1)),
        purchase_price: Math.max(0, Number(body.purchase_price || 0)),
        purchase_date: body.purchase_date ? new Date(body.purchase_date) : new Date(),
        condition: String(body.condition || "Baik"),
        notes: body.notes ? String(body.notes) : null,
      },
    });
    return NextResponse.json({ asset: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal menambah aset kerja.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
