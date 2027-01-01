import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { computeEditionMetrics, DEFAULT_OUTER_BOX_FEE, formatQty } from "@/lib/bom";
import { DEFAULT_PAYMENT_INFO, isStoreComingSoon, resolveStoreName } from "@/lib/brand";
import PublicOrderForm from "@/components/PublicOrderForm";

export const dynamic = "force-dynamic";

export default async function PublicOrderSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [editions, settings] = await Promise.all([
    prisma.edition.findMany({
      where: { is_active: true, is_archived: false },
      include: {
        items: {
          include: { raw_material: true },
          orderBy: { raw_material: { category: "asc" } },
        },
      },
      orderBy: { created_at: "asc" },
    }),
    prisma.appSetting.findMany(),
  ]);

  if (editions.length === 0) {
    notFound();
  }

  const settingsMap = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  const outerBoxFee = Number(settingsMap.outer_box_fee) || DEFAULT_OUTER_BOX_FEE;
  const paymentInfo = settingsMap.payment_info?.trim() || DEFAULT_PAYMENT_INFO;
  const comingSoon = isStoreComingSoon(settingsMap.store_coming_soon);

  const options = editions.map((ed) => {
    const metrics = computeEditionMetrics(ed);
    return {
      id: ed.id,
      slug: ed.slug,
      name: ed.name,
      description: ed.description,
      image_url: ed.image_url,
      video_url: ed.video_url,
      selling_price: ed.selling_price,
      max_stock: metrics.maxStock,
      item_names: ed.items.map((i) => i.raw_material.name),
      bom_display: ed.items.map((i) => ({
        sku_code: i.raw_material.sku_code,
        name: i.raw_material.name,
        category: i.raw_material.category,
        qty_label: formatQty(i.qty_needed, i.raw_material.unit),
      })),
    };
  });

  return (
    <PublicOrderForm
      storeName={resolveStoreName(settingsMap.store_name)}
      editions={options}
      initialSlug={slug}
      outerBoxFee={outerBoxFee}
      paymentInfo={paymentInfo}
      comingSoon={comingSoon}
    />
  );
}
