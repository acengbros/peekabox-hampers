import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { computeEditionMetrics } from "@/lib/bom";
import { resolveStoreName } from "@/lib/brand";
import ErpShell from "@/components/ErpShell";
import InventoryHubClient from "@/components/InventoryHubClient";

export const dynamic = "force-dynamic";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "OWNER") redirect("/packing");

  const sp = await searchParams;
  const initialTab = sp.tab === "edisi" ? "EDISI" : "STOK";

  const [materials, capex, editions, storeSetting] = await Promise.all([
    prisma.rawMaterial.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
    prisma.capexAsset.findMany({ orderBy: { created_at: "desc" } }),
    prisma.edition.findMany({
      include: {
        items: {
          include: { raw_material: true },
          orderBy: { raw_material: { category: "asc" } },
        },
      },
      orderBy: [{ is_archived: "asc" }, { created_at: "asc" }],
    }),
    prisma.appSetting.findUnique({ where: { key: "store_name" } }),
  ]);

  const serializedMaterials = materials.map((m) => ({
    id: m.id,
    sku_code: m.sku_code,
    name: m.name,
    category: m.category,
    stock_type: m.stock_type,
    unit: m.unit,
    cost_price: m.cost_price,
    current_stock: m.current_stock,
    min_stock_alert: m.min_stock_alert,
    expired_date: m.expired_date ? m.expired_date.toISOString() : null,
    notes: m.notes,
  }));

  const serializedCapex = capex.map((a) => ({
    id: a.id,
    asset_code: a.asset_code,
    name: a.name,
    quantity: a.quantity,
    purchase_price: a.purchase_price,
    purchase_date: a.purchase_date.toISOString(),
    condition: a.condition,
    notes: a.notes,
  }));

  const serializedEditions = editions.map((ed) => {
    const metrics = computeEditionMetrics(ed);
    return {
      id: ed.id,
      slug: ed.slug,
      name: ed.name,
      description: ed.description,
      image_url: ed.image_url,
      video_url: ed.video_url,
      selling_price: ed.selling_price,
      is_active: ed.is_active,
      is_archived: ed.is_archived,
      items: ed.items.map((it) => ({
        id: it.id,
        raw_material_id: it.raw_material_id,
        qty_needed: it.qty_needed,
        raw_material: {
          id: it.raw_material.id,
          sku_code: it.raw_material.sku_code,
          name: it.raw_material.name,
          unit: it.raw_material.unit,
          cost_price: it.raw_material.cost_price,
          current_stock: it.raw_material.current_stock,
        },
      })),
      metrics,
    };
  });

  return (
    <ErpShell user={user} storeName={resolveStoreName(storeSetting?.value)}>
      <InventoryHubClient
        role={user.role}
        initialTab={initialTab}
        materials={serializedMaterials}
        capex={serializedCapex}
        editions={serializedEditions}
      />
    </ErpShell>
  );
}
