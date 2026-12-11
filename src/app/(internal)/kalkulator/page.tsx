import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { computeEditionMetrics } from "@/lib/bom";
import { resolveStoreName } from "@/lib/brand";
import {
  DEFAULT_REINVEST_PERCENT,
  DEFAULT_SHOPEE_FEE_PERCENT,
} from "@/lib/finance";
import ErpShell from "@/components/ErpShell";
import CalculatorClient from "@/components/CalculatorClient";

export const dynamic = "force-dynamic";

export default async function KalkulatorPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "OWNER") redirect("/packing");

  const [editions, settingsRows, orderSums, purchaseSums] = await Promise.all([
    prisma.edition.findMany({
      where: { is_archived: false },
      include: { items: { include: { raw_material: true } } },
      orderBy: { created_at: "asc" },
    }),
    prisma.appSetting.findMany(),
    prisma.order.aggregate({
      where: {
        status: { notIn: ["PENDING_PAYMENT", "CANCELLED", "RETURNED"] },
      },
      _sum: {
        hpp_snapshot: true,
        reinvest_amount: true,
      },
    }),
    prisma.purchaseLog.aggregate({
      _sum: { total_cost: true },
    }),
  ]);

  const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
  const storeName = resolveStoreName(settingsMap.store_name);
  const shopeeFee = Number(settingsMap.shopee_fee_percent);
  const reinvestPct = Number(settingsMap.reinvest_profit_percent);

  const totalPurchaseSpend = purchaseSums._sum.total_cost || 0;
  const revolvingCapital =
    (orderSums._sum.hpp_snapshot || 0) +
    (orderSums._sum.reinvest_amount || 0) -
    totalPurchaseSpend;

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
