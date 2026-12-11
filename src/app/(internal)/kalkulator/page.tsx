import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { computeEditionMetrics } from "@/lib/bom";
import {
  DEFAULT_REINVEST_PERCENT,
  DEFAULT_SHOPEE_FEE_PERCENT,
  findPurchaseLogsSafe,
} from "@/lib/finance";
import ErpShell from "@/components/ErpShell";
import CalculatorClient from "@/components/CalculatorClient";

export const dynamic = "force-dynamic";

export default async function KalkulatorPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "OWNER") redirect("/packing");

  const [editions, settingsRows, orders, purchaseLogs] = await Promise.all([
    prisma.edition.findMany({
      where: { is_archived: false },
      include: { items: { include: { raw_material: true } } },
      orderBy: { created_at: "asc" },
    }),
    prisma.appSetting.findMany(),
    prisma.order.findMany({
      where: {
        status: { notIn: ["PENDING_PAYMENT", "CANCELLED", "RETURNED"] },
      },
    }),
    findPurchaseLogsSafe(200),
  ]);

  const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
  const storeName = settingsMap.store_name || "PinkBox Hampers Studio";
  const shopeeFee = Number(settingsMap.shopee_fee_percent);
  const reinvestPct = Number(settingsMap.reinvest_profit_percent);

  const totalPurchaseSpend = purchaseLogs.reduce((s, p) => s + p.total_cost, 0);
  const revolvingCapital =
    orders.reduce((s, o) => s + o.hpp_snapshot + o.reinvest_amount, 0) - totalPurchaseSpend;

  return (
    <ErpShell user={user} storeName={storeName}>
      <CalculatorClient
        editions={editions.map((ed) => ({
          id: ed.id,
          name: ed.name,
          selling_price: ed.selling_price,
          hpp: computeEditionMetrics(ed).hpp,
        }))}
        defaultShopeeFee={
          Number.isFinite(shopeeFee) && shopeeFee >= 0 ? shopeeFee : DEFAULT_SHOPEE_FEE_PERCENT
        }
        defaultReinvestPct={
          Number.isFinite(reinvestPct) && reinvestPct >= 0 ? reinvestPct : DEFAULT_REINVEST_PERCENT
        }
        initialRevolvingCapital={revolvingCapital}
      />
    </ErpShell>
  );
}
