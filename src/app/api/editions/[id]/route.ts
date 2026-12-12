import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeEditionMetrics } from "@/lib/bom";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json(
      { error: "Hanya Owner yang dapat mengedit resep edisi." },
      { status: 403 }
    );
  }

  const { id } = await context.params;

  try {
    const body = await req.json();
    const items = Array.isArray(body.items) ? body.items : null;

    const updated = await prisma.$transaction(async (tx) => {
      if (items !== null) {
        await tx.editionItem.deleteMany({ where: { edition_id: id } });
      }

      return tx.edition.update({
        where: { id },
        data: {
          name: body.name !== undefined ? String(body.name).trim() : undefined,
          slug: body.slug !== undefined ? String(body.slug).trim() : undefined,
          description:
            body.description !== undefined
              ? body.description
                ? String(body.description).trim()
                : null
              : undefined,
          image_url:
            body.image_url !== undefined
              ? body.image_url
                ? String(body.image_url).trim()
                : null
              : undefined,
          video_url:
            body.video_url !== undefined
              ? body.video_url
                ? String(body.video_url).trim()
                : null
              : undefined,
          selling_price:
            body.selling_price !== undefined ? Number(body.selling_price) : undefined,
          is_active: body.is_active !== undefined ? Boolean(body.is_active) : undefined,
          is_archived: body.is_archived !== undefined ? Boolean(body.is_archived) : undefined,
          ...(items !== null
            ? {
                items: {
                  create: items
                    .filter(
                      (i: { raw_material_id: string; qty_needed: number }) =>
                        i.raw_material_id && Number(i.qty_needed) > 0
                    )
                    .map((i: { raw_material_id: string; qty_needed: number }) => ({
                      raw_material_id: i.raw_material_id,
                      qty_needed: Number(i.qty_needed),
                    })),
                },
              }
            : {}),
        },
        include: {
          items: { include: { raw_material: true } },
        },
      });
    });

    return NextResponse.json({
      edition: { ...updated, metrics: computeEditionMetrics(updated) },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memperbarui edisi.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat menghapus edisi." }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    await prisma.edition.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Edisi tidak bisa dihapus karena sudah memiliki riwayat pesanan. Gunakan tombol Arsipkan." },
      { status: 400 }
    );
  }
}
