import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  AIR_PILLOW_SKU,
  buildOrderRequirements,
  computeEditionMetrics,
  daysUntilExpiry,
  DEFAULT_OUTER_BOX_FEE,
  OUTER_BOX_SKU,
  OUTER_BUBBLE_SKU,
} from "@/lib/bom";
import { findPurchaseLogsSafe } from "@/lib/finance";
import { isStoreComingSoon, resolveStoreName } from "@/lib/brand";
import ErpShell from "@/components/ErpShell";
import OrdersClient from "@/components/OrdersClient";
import StoreStatusToggleBanner from "@/components/StoreStatusToggleBanner";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "OWNER") redirect("/packing");

  const [settingsRows, orders, editions, materials, purchaseLogs] =
    await Promise.all([
      prisma.appSetting.findMany(),
      prisma.order.findMany({
        include: {
          claimed_by: { select: { id: true, username: true, full_name: true } },
          edition: {
            include: {
              items: { include: { raw_material: true } },
            },
          },
        },
        orderBy: { created_at: "desc" },
      }),
      prisma.edition.findMany({
        where: { is_archived: false },
        include: { items: { include: { raw_material: true } } },
        orderBy: { created_at: "asc" },
      }),
      prisma.rawMaterial.findMany(),
      findPurchaseLogsSafe(200),
    ]);

  const outerBox = materials.find((m) => m.sku_code === OUTER_BOX_SKU) ?? null;
  const outerBubble = materials.find((m) => m.sku_code === OUTER_BUBBLE_SKU) ?? null;
  const airPillow = materials.find((m) => m.sku_code === AIR_PILLOW_SKU) ?? null;

  const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
  const storeName = resolveStoreName(settingsMap.store_name);
  const outerBoxFee = Number(settingsMap.outer_box_fee) || DEFAULT_OUTER_BOX_FEE;

  const lowStockCount = materials.filter((m) => m.current_stock <= m.min_stock_alert).length;
  const fefoCount = materials.filter((m) => {
    const d = daysUntilExpiry(m.expired_date);
    return d !== null && d <= 30;
  }).length;

  const activePaidOrders = orders.filter(
    (o) =>
      o.status !== "PENDING_PAYMENT" &&
      o.status !== "CANCELLED" &&
      o.status !== "RETURNED"
  );
  const totalPurchaseSpend = purchaseLogs.reduce((s, p) => s + p.total_cost, 0);
  const revolvingCapital =
    activePaidOrders.reduce((s, o) => s + o.hpp_snapshot + o.reinvest_amount, 0) -
    totalPurchaseSpend;
  const ownerProfitBalance = activePaidOrders.reduce((s, o) => s + o.owner_take_amount, 0);
  const inventoryAssetValue = Math.round(
    materials.reduce((s, m) => s + Math.max(0, m.current_stock) * m.cost_price, 0)
  );

  return (
    <ErpShell user={user} storeName={storeName}>
      <StoreStatusToggleBanner
        initialComingSoon={isStoreComingSoon(settingsMap.store_coming_soon)}
      />
      <OrdersClient
        initialOrders={orders.map((o) => ({
          id: o.id,
          order_number: o.order_number,
          channel: o.channel,
          status: o.status,
          edition_id: o.edition_id,
          edition_name_snapshot: o.edition_name_snapshot,
          quantity: o.quantity,
          use_outer_box: o.use_outer_box,
          outer_box_fee: o.outer_box_fee,
          unit_price: o.unit_price,
          total_price: o.total_price,
          hpp_snapshot: o.hpp_snapshot,
          sender_name: o.sender_name,
          recipient_name: o.recipient_name,
          recipient_phone: o.recipient_phone,
          shipping_address: o.shipping_address,
          courier: o.courier,
          tracking_number: o.tracking_number,
          wish_card_text: o.wish_card_text,
          buyer_notes: o.buyer_notes,
          special_note: o.special_note,
          qc_photo_url: o.qc_photo_url,
          payment_proof_url: o.payment_proof_url,
          payment_status: o.payment_status,
          payment_reviewed_by: o.payment_reviewed_by,
          payment_reviewed_at: o.payment_reviewed_at ? o.payment_reviewed_at.toISOString() : null,
          payment_reject_reason: o.payment_reject_reason,
          deadline_at: o.deadline_at ? o.deadline_at.toISOString() : null,
          is_printed: o.is_printed,
          stock_deducted: o.stock_deducted,
          claimed_by_username: o.claimed_by?.username ?? null,
          claimed_by_name: o.claimed_by?.full_name ?? null,
          packed_by_name: o.packed_by_name,
          created_at: o.created_at.toISOString(),
          checklist_items: buildOrderRequirements({
            editionItems: o.edition.items,
            quantity: o.quantity,
            useOuterBox: o.use_outer_box,
            outerBoxMaterial: outerBox,
            outerBubbleMaterial: outerBubble,
            airPillowMaterial: airPillow,
          }).requirements.map((r) => ({
            raw_material_id: r.raw_material.id,
            name: r.raw_material.name,
            unit: r.raw_material.unit,
            stock_type: r.raw_material.stock_type,
            category: r.raw_material.category,
            qty_needed: r.qty_needed,
          })),
        }))}
        editions={editions.map((ed) => ({
          id: ed.id,
          name: ed.name,
          slug: ed.slug,
          selling_price: ed.selling_price,
          max_stock: computeEditionMetrics(ed).maxStock,
        }))}
        outerBoxFee={outerBoxFee}
        alerts={{ lowStockCount, fefoCount }}
        capitalCards={{
          revolvingCapital,
          ownerProfitBalance,
          inventoryAssetValue,
        }}
      />
    </ErpShell>
  );
}
