import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { OrderStatus } from "@prisma/client";
import { findPurchaseLogsSafe } from "@/lib/finance";
import { DEFAULT_PAYMENT_INFO, isStoreComingSoon, resolveAdminWaNumber, resolveStoreName } from "@/lib/brand";
import ErpShell from "@/components/ErpShell";
import AuditClient from "@/components/AuditClient";

export const dynamic = "force-dynamic";

function getThirtyDaysAgo(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d;
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "OWNER") redirect("/packing");

  const sp = await searchParams;
  const initialTab = sp.tab === "finance" ? "FINANCE" : "AUDIT";

  const thirtyDaysAgo = getThirtyDaysAgo();

  const [
    stockOutLogs,
    users,
    orders,
    expenses,
    stockLogs,
    purchaseLogs,
    capexAssets,
    settingsRows,
    rawMaterials,
    stockOutItems30d,
  ] = await Promise.all([
    prisma.stockOutLog.findMany({
      include: { items: { orderBy: { material_name: "asc" } } },
      orderBy: { packed_at: "desc" },
    }),
    prisma.user.findMany({ select: { full_name: true }, orderBy: { full_name: "asc" } }),
    prisma.order.findMany({
      where: {
        status: {
          notIn: [OrderStatus.CANCELLED, OrderStatus.RETURNED, OrderStatus.PENDING_PAYMENT],
        },
      },
    }),
    prisma.operationalExpense.findMany({ orderBy: { expense_date: "desc" } }),
    prisma.stockLog.findMany({
      take: 30,
      include: { raw_material: true, order: true },
      orderBy: { created_at: "desc" },
    }),
    findPurchaseLogsSafe(50),
    prisma.capexAsset.findMany(),
    prisma.appSetting.findMany(),
    prisma.rawMaterial.findMany({
      where: { current_stock: { gt: 0 } },
      orderBy: { name: "asc" },
    }),
    prisma.stockOutLogItem.findMany({
      where: {
        stock_out: { packed_at: { gte: thirtyDaysAgo } },
      },
      select: {
        raw_material_id: true,
        qty_out: true,
      },
    }),
  ]);

  const editionPerfMap = new Map<
    string,
    { id: string; name: string; unitsSold: number; revenue: number; estimatedMargin: number }
  >();
  for (const o of orders) {
    const margin = Math.round(o.total_price - o.hpp_snapshot - o.platform_fee);
    const prev = editionPerfMap.get(o.edition_id);
    if (!prev) {
      editionPerfMap.set(o.edition_id, {
        id: o.edition_id,
        name: o.edition_name_snapshot,
        unitsSold: o.quantity,
        revenue: Math.round(o.total_price),
        estimatedMargin: margin,
      });
    } else {
      prev.unitsSold += o.quantity;
      prev.revenue += Math.round(o.total_price);
      prev.estimatedMargin += margin;
    }
  }
  const topEditions = Array.from(editionPerfMap.values())
    .sort((a, b) => b.unitsSold - a.unitsSold || b.estimatedMargin - a.estimatedMargin)
    .slice(0, 5);

  const qtyOut30dMap = new Map<string, number>();
  for (const it of stockOutItems30d) {
    qtyOut30dMap.set(it.raw_material_id, (qtyOut30dMap.get(it.raw_material_id) || 0) + it.qty_out);
  }
  const slowMovingMaterials = rawMaterials
    .map((m) => ({
      id: m.id,
      sku_code: m.sku_code,
      name: m.name,
      category: m.category,
      current_stock: m.current_stock,
      unit: m.unit,
      stockValue: Math.round(m.current_stock * m.cost_price),
      qtyOut30d: Math.round((qtyOut30dMap.get(m.id) || 0) * 100) / 100,
    }))
    .sort((a, b) => a.qtyOut30d - b.qtyOut30d || b.stockValue - a.stockValue)
    .slice(0, 6);

  const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));

  const omzet = orders.reduce((s, o) => s + o.total_price, 0);
  const hppUsed = orders.reduce((s, o) => s + o.hpp_snapshot, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = omzet - hppUsed - totalExpenses;
  const totalCapex = capexAssets.reduce((s, a) => s + a.purchase_price * a.quantity, 0);

  return (
    <ErpShell user={user} storeName={resolveStoreName(settingsMap.store_name)}>
      <AuditClient
        initialTab={initialTab}
        initialLogs={stockOutLogs.map((l) => ({
          id: l.id,
          order_number: l.order_number,
          edition_name_snapshot: l.edition_name_snapshot,
          quantity: l.quantity,
          use_outer_box: l.use_outer_box,
          packed_by_name: l.packed_by_name,
          packed_at: l.packed_at.toISOString(),
          items: l.items,
        }))}
        packerNames={users.map((u) => u.full_name)}
        analyticsProps={{ topEditions, slowMovingMaterials }}
        financeProps={{
          summary: {
            omzet,
            hppUsed,
            totalExpenses,
            netProfit,
            totalCapex,
            paidOrderCount: orders.length,
          },
          initialExpenses: expenses.map((e) => ({
            id: e.id,
            title: e.title,
            category: e.category,
            amount: e.amount,
            expense_date: e.expense_date.toISOString(),
            notes: e.notes,
          })),
          stockLogs: stockLogs.map((l) => ({
            id: l.id,
            change_qty: l.change_qty,
            balance_after: l.balance_after,
            reason: l.reason,
            notes: l.notes,
            created_at: l.created_at.toISOString(),
            material_name: l.raw_material.name,
            material_unit: l.raw_material.unit,
            order_number: l.order?.order_number ?? null,
          })),
          purchaseLogs: purchaseLogs.map((p) => ({
            id: p.id,
            material_name: p.material_name,
            unit: p.unit,
            qty_added: p.qty_added,
            total_cost: p.total_cost,
            unit_cost: p.unit_cost,
            supplier: p.supplier,
            purchased_by: p.purchased_by,
            purchased_at: p.purchased_at.toISOString(),
          })),
          initialSettings: {
            store_name: resolveStoreName(settingsMap.store_name),
            whatsapp_admin: resolveAdminWaNumber(settingsMap.whatsapp_admin),
            outer_box_fee: settingsMap.outer_box_fee || "3000",
            shopee_fee_percent: settingsMap.shopee_fee_percent || "8",
            reinvest_profit_percent: settingsMap.reinvest_profit_percent || "70",
            payment_info: settingsMap.payment_info || DEFAULT_PAYMENT_INFO,
            store_coming_soon: isStoreComingSoon(settingsMap.store_coming_soon) ? "true" : "false",
          },
        }}
      />
    </ErpShell>
  );
}
