import { prisma } from "@/lib/prisma";
import { computeEditionMetrics } from "@/lib/bom";
import { BRAND_SLOGAN, isStoreComingSoon, resolveAdminWaNumber, resolveStoreName } from "@/lib/brand";
import PublicEditorialShowcase, {
  type PublicEditionCard,
} from "@/components/PublicEditorialShowcase";

export const dynamic = "force-dynamic";

export default async function PublicCatalogPage() {
  const [editions, settingsRows] = await Promise.all([
    prisma.edition.findMany({
      where: { is_active: true, is_archived: false },
      include: { items: { include: { raw_material: true } } },
      orderBy: { created_at: "asc" },
    }),
    prisma.appSetting.findMany({
      where: { key: { in: ["store_name", "whatsapp_admin", "store_coming_soon"] } },
    }),
  ]);

  const map = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
  const storeName = resolveStoreName(map.store_name);
  const comingSoon = isStoreComingSoon(map.store_coming_soon);
  const waNumber = resolveAdminWaNumber(map.whatsapp_admin || process.env.NEXT_PUBLIC_WHATSAPP_ADMIN);
  const whatsappContactUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    `Halo Admin ${storeName} (${BRAND_SLOGAN})! Saya mau tanya-tanya soal koleksi hampersnya dong.`
  )}`;
  const whatsappBulkUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    `Halo Admin ${storeName}, saya tertarik tanya paket hampers untuk kebutuhan kantor/event (>10 box).`
  )}`;

  const cards: PublicEditionCard[] = editions.map((ed) => {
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
    };
  });

  return (
    <PublicEditorialShowcase
      storeName={storeName}
      editions={cards}
      whatsappContactUrl={whatsappContactUrl}
      whatsappBulkUrl={whatsappBulkUrl}
      comingSoon={comingSoon}
    />
  );
}
