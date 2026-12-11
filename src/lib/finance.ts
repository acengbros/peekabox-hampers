import { Prisma, OrderChannel, type PurchaseLog } from "@prisma/client";
import { prisma } from "./prisma";

export async function findPurchaseLogsSafe(take = 50): Promise<PurchaseLog[]> {
  if (prisma.purchaseLog) {
    return prisma.purchaseLog.findMany({
      orderBy: { purchased_at: "desc" },
      take,
    });
  }
  try {
    return await prisma.$queryRaw<PurchaseLog[]>`
      SELECT * FROM purchase_logs ORDER BY purchased_at DESC LIMIT ${take}
    `;
  } catch {
    return [];
  }
}

export const DEFAULT_SHOPEE_FEE_PERCENT = 8;
export const DEFAULT_REINVEST_PERCENT = 70;

export async function getProfitSettings(tx: Prisma.TransactionClient) {
  const rows = await tx.appSetting.findMany({
    where: { key: { in: ["shopee_fee_percent", "reinvest_profit_percent"] } },
  });
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));

  const shopeeFee = Number(map.shopee_fee_percent);
  const reinvest = Number(map.reinvest_profit_percent);

  return {
    shopeeFeePercent:
      Number.isFinite(shopeeFee) && shopeeFee >= 0 && shopeeFee < 100
        ? shopeeFee
        : DEFAULT_SHOPEE_FEE_PERCENT,
    reinvestPercent:
      Number.isFinite(reinvest) && reinvest >= 0 && reinvest <= 100
        ? reinvest
        : DEFAULT_REINVEST_PERCENT,
  };
}

export function computeOrderProfitSplit(params: {
  totalPrice: number;
  hppTotal: number;
  channel: OrderChannel;
  shopeeFeePercent: number;
  reinvestPercent: number;
}) {
  const { totalPrice, hppTotal, channel, shopeeFeePercent, reinvestPercent } = params;
  const order_source = channel === OrderChannel.SHOPEE ? "SHOPEE" : "DIRECT_WA_IG";
  const platform_fee =
    order_source === "SHOPEE" ? Math.round((totalPrice * shopeeFeePercent) / 100) : 0;
  const net_profit = Math.round(totalPrice - hppTotal - platform_fee);

  if (net_profit <= 0) {
    return {
      order_source,
      platform_fee,
      net_profit,
      reinvest_amount: 0,
      owner_take_amount: net_profit,
    };
  }

  const reinvest_amount = Math.round((net_profit * reinvestPercent) / 100);
  const owner_take_amount = net_profit - reinvest_amount;

  return {
    order_source,
    platform_fee,
    net_profit,
    reinvest_amount,
    owner_take_amount,
  };
}
