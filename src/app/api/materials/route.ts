import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { MaterialCategory, StockType } from "@prisma/client";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const owner = user.role === "OWNER";

  const materials = await prisma.rawMaterial.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });

  const payload = materials.map((m) => ({
    ...m,
    cost_price: owner ? m.cost_price : null,
  }));

  return NextResponse.json({ materials: payload, role: user.role });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json(
      { error: "Hanya Owner yang dapat menambah master bahan baku." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const sku_code = String(body.sku_code || "").trim().toUpperCase();
    const name = String(body.name || "").trim();
    const category = body.category as MaterialCategory;
    const stock_type = body.stock_type as StockType;
    const unit = String(body.unit || "pcs").trim();
    const cost_price = Number(body.cost_price || 0);
    const current_stock = Number(body.current_stock || 0);
    const min_stock_alert = Number(body.min_stock_alert || 0);
    const expired_date = body.expired_date ? new Date(body.expired_date) : null;
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!sku_code || !name) {
      return NextResponse.json({ error: "SKU dan Nama bahan wajib diisi." }, { status: 400 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const mat = await tx.rawMaterial.create({
        data: {
          sku_code,
          name,
          category,
          stock_type,
          unit,
          cost_price,
          current_stock,
          min_stock_alert,
          expired_date,
          notes,
        },
      });

      if (current_stock > 0) {
        await tx.stockLog.create({
          data: {
            raw_material_id: mat.id,
            change_qty: current_stock,
            balance_after: current_stock,
            reason: "RESTOCK",
            notes: "Stok awal bahan baru",
          },
        });
      }

      return mat;
    });

    return NextResponse.json({ material: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal menyimpan bahan baku.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
