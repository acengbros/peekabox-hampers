import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeEditionMetrics } from "@/lib/bom";
import { getCurrentUser } from "@/lib/auth";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json(
      { error: "Hanya Owner yang dapat menduplikasi edisi." },
      { status: 403 }
    );
  }

  const { id } = await context.params;

  try {
    const source = await prisma.edition.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!source) {
      return NextResponse.json({ error: "Edisi sumber tidak ditemukan." }, { status: 404 });
    }

    const suffix = Date.now().toString().slice(-4);
    const created = await prisma.edition.create({
      data: {
        name: `${source.name} (Copy)`,
        slug: `${source.slug}-copy-${suffix}`,
        description: source.description,
        image_url: source.image_url,
        video_url: source.video_url,
        selling_price: source.selling_price,
        is_active: true,
        is_archived: false,
        items: {
          create: source.items.map((it) => ({
            raw_material_id: it.raw_material_id,
            qty_needed: it.qty_needed,
          })),
        },
      },
      include: {
        items: { include: { raw_material: true } },
      },
    });

    return NextResponse.json(
      { edition: { ...created, metrics: computeEditionMetrics(created) } },
      { status: 201 }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal menduplikasi edisi.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
