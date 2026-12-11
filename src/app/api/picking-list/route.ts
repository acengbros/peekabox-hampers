import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { OrderStatus } from "@prisma/client";
import {
  AIR_PILLOW_SKU,
  buildOrderRequirements,
  OUTER_BOX_SKU,
  OUTER_BUBBLE_SKU,
} from "@/lib/bom";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [orders, outerBox, outerBubble, airPillow] = await Promise.all([
    prisma.order.findMany({
      where: { status: { in: [OrderStatus.NEED_ASSEMBLY, OrderStatus.IN_PROGRESS] } },
      include: {
        edition: {
          include: {
            items: { include: { raw_material: true } },
          },
        },
      },
      orderBy: { created_at: "asc" },
    }),
    prisma.rawMaterial.findUnique({ where: { sku_code: OUTER_BOX_SKU } }),
    prisma.rawMaterial.findUnique({ where: { sku_code: OUTER_BUBBLE_SKU } }),
    prisma.rawMaterial.findUnique({ where: { sku_code: AIR_PILLOW_SKU } }),
  ]);

  const aggregated = new Map<
    string,
    {
      raw_material_id: string;
      sku_code: string;
      name: string;
      category: string;
      stock_type: string;
      unit: string;
      total_qty_needed: number;
      current_stock: number;
      expired_date: Date | null;
    }
  >();

  for (const order of orders) {
    const { requirements } = buildOrderRequirements({
      editionItems: order.edition.items,
      quantity: order.quantity,
      useOuterBox: order.use_outer_box,
      outerBoxMaterial: outerBox,
      outerBubbleMaterial: outerBubble,
      airPillowMaterial: airPillow,
    });

    for (const req of requirements) {
      const m = req.raw_material;
      const existing = aggregated.get(m.id);
      if (existing) {
        existing.total_qty_needed = Number((existing.total_qty_needed + req.qty_needed).toFixed(4));
      } else {
        aggregated.set(m.id, {
          raw_material_id: m.id,
          sku_code: m.sku_code,
          name: m.name,
          category: m.category,
          stock_type: m.stock_type,
          unit: m.unit,
          total_qty_needed: req.qty_needed,
          current_stock: m.current_stock,
          expired_date: m.expired_date,
        });
      }
    }
  }

  const pickingItems = Array.from(aggregated.values()).sort(
    (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
  );

  return NextResponse.json({
    orderCount: orders.length,
    totalPackages: orders.reduce((s, o) => s + o.quantity, 0),
    outerBoxCount: orders.filter((o) => o.use_outer_box).reduce((s, o) => s + o.quantity, 0),
    pickingItems,
    orders: orders.map((o) => ({
      id: o.id,
      order_number: o.order_number,
      edition_name: o.edition_name_snapshot,
      quantity: o.quantity,
      use_outer_box: o.use_outer_box,
      recipient_name: o.recipient_name,
      sender_name: o.sender_name,
    })),
  });
}
