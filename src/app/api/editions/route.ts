import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeEditionMetrics } from "@/lib/bom";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const owner = user.role === "OWNER";
  const includeArchived = req.nextUrl.searchParams.get("include_archived") === "1";

  const editions = await prisma.edition.findMany({
    where: includeArchived ? undefined : { is_archived: false },
    include: {
      items: {
        include: { raw_material: true },
        orderBy: { raw_material: { category: "asc" } },
      },
    },
    orderBy: [{ is_archived: "asc" }, { created_at: "asc" }],
  });

  const enriched = editions.map((ed) => {
    const metrics = computeEditionMetrics(ed);
    return {
      ...ed,
      selling_price: owner ? ed.selling_price : 0,
      items: ed.items.map((it) => ({
        ...it,
        raw_material: {
          ...it.raw_material,
          cost_price: owner ? it.raw_material.cost_price : null,
        },
      })),
      metrics: {
        maxStock: metrics.maxStock,
        bottleneck: metrics.bottleneck,
        hpp: owner ? metrics.hpp : null,
        marginAmount: owner ? metrics.marginAmount : null,
        marginPercent: owner ? metrics.marginPercent : null,
      },
    };
  });

  return NextResponse.json({ editions: enriched, role: user.role });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json(
      { error: "Hanya Owner yang dapat membuat atau mengubah edisi hampers." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const slug = String(
      body.slug ||
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")
    ).trim();
    const description = body.description ? String(body.description).trim() : null;
    const image_url = body.image_url ? String(body.image_url).trim() : null;
    const video_url = body.video_url ? String(body.video_url).trim() : null;
    const selling_price = Number(body.selling_price || 0);
    const items = Array.isArray(body.items) ? body.items : [];

    if (!name || !slug) {
      return NextResponse.json({ error: "Nama dan slug edisi wajib diisi." }, { status: 400 });
    }

    const created = await prisma.edition.create({
      data: {
        name,
        slug,
        description,
        image_url,
        video_url,
        selling_price,
        is_active: body.is_active !== false,
        items: {
          create: items
            .filter((i: { raw_material_id: string; qty_needed: number }) => i.raw_material_id && Number(i.qty_needed) > 0)
            .map((i: { raw_material_id: string; qty_needed: number }) => ({
              raw_material_id: i.raw_material_id,
              qty_needed: Number(i.qty_needed),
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
    const msg = err instanceof Error ? err.message : "Gagal membuat edisi.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
