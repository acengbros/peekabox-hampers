import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { OrderStatus } from "@prisma/client";
import { findPurchaseLogsSafe } from "@/lib/finance";
import { resolveStoreName } from "@/lib/brand";
import ErpShell from "@/components/ErpShell";
import AuditClient from "@/components/AuditClient";

export const dynamic = "force-dynamic";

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

  const [stockOutLogs, users, orders, expenses, stockLogs, purchaseLogs, capexAssets, settingsRows] =
    await Promise.all([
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
    ]);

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
            whatsapp_admin: settingsMap.whatsapp_admin || "6281234567890",
            outer_box_fee: settingsMap.outer_box_fee || "3000",
            shopee_fee_percent: settingsMap.shopee_fee_percent || "8",
            reinvest_profit_percent: settingsMap.reinvest_profit_percent || "70",
          },
        }}
      />
    </ErpShell>
  );
}
