import { Prisma, OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "./prisma";
import {
  AIR_PILLOW_SKU,
  buildOrderRequirements,
  DEFAULT_OUTER_BOX_FEE,
  OUTER_BOX_SKU,
  OUTER_BUBBLE_SKU,
} from "./bom";
import { computeOrderProfitSplit, getProfitSettings } from "./finance";
import type { SessionUser } from "./auth";

export async function getConditionalMaterials(tx: Prisma.TransactionClient) {
  const [outerBox, outerBubble, airPillow] = await Promise.all([
    tx.rawMaterial.findUnique({ where: { sku_code: OUTER_BOX_SKU } }),
    tx.rawMaterial.findUnique({ where: { sku_code: OUTER_BUBBLE_SKU } }),
    tx.rawMaterial.findUnique({ where: { sku_code: AIR_PILLOW_SKU } }),
  ]);
  return { outerBox, outerBubble, airPillow };
}

export async function getOuterBoxFeeSetting(tx: Prisma.TransactionClient): Promise<number> {
  const setting = await tx.appSetting.findUnique({ where: { key: "outer_box_fee" } });
  const parsed = Number(setting?.value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_OUTER_BOX_FEE;
}

export async function deductOrderStockInTx(tx: Prisma.TransactionClient, orderId: string) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: {
      edition: {
        include: {
          items: {
            include: { raw_material: true },
          },
        },
      },
    },
  });

  if (!order) {
    throw new Error("Pesanan tidak ditemukan.");
  }

  if (order.stock_deducted) {
    return tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.NEED_ASSEMBLY,
        claimed_by_id: null,
        claimed_at: null,
      },
    });
  }

  const { outerBox, outerBubble, airPillow } = await getConditionalMaterials(tx);
  const { requirements, totalHpp } = buildOrderRequirements({
    editionItems: order.edition.items,
    quantity: order.quantity,
    useOuterBox: order.use_outer_box,
    outerBoxMaterial: outerBox,
    outerBubbleMaterial: outerBubble,
    airPillowMaterial: airPillow,
  });

  const shortages: string[] = [];
  for (const req of requirements) {
    if (req.raw_material.current_stock < req.qty_needed) {
      shortages.push(
        `${req.raw_material.name} (butuh ${req.qty_needed} ${req.raw_material.unit}, sisa ${req.raw_material.current_stock} ${req.raw_material.unit})`
      );
    }
  }

  if (shortages.length > 0) {
    throw new Error(`Stok bahan tidak mencukupi: ${shortages.join("; ")}`);
  }

  for (const req of requirements) {
    const newBalance = Number((req.raw_material.current_stock - req.qty_needed).toFixed(4));
    await tx.rawMaterial.update({
      where: { id: req.raw_material.id },
      data: { current_stock: newBalance },
    });

    await tx.stockLog.create({
      data: {
        raw_material_id: req.raw_material.id,
        order_id: order.id,
        change_qty: -req.qty_needed,
        balance_after: newBalance,
        reason: "BOOKING_ORDER",
        notes: `Booking anti-overselling ${order.order_number} (${order.edition_name_snapshot} x${order.quantity})`,
      },
    });
  }

  const { shopeeFeePercent, reinvestPercent } = await getProfitSettings(tx);
  const split = computeOrderProfitSplit({
    totalPrice: order.total_price,
    hppTotal: totalHpp,
    channel: order.channel,
    shopeeFeePercent,
    reinvestPercent,
  });

  return tx.order.update({
    where: { id: order.id },
    data: {
      status: OrderStatus.NEED_ASSEMBLY,
      stock_deducted: true,
      hpp_snapshot: totalHpp,
      ...split,
      assembled_at: new Date(),
      claimed_by_id: null,
      claimed_at: null,
    },
  });
}

/**
 * Atomic Locking Anti Double-Claim:
 * Hanya berhasil jika status masih NEED_ASSEMBLY dan claimed_by_id masih null.
 */
export async function claimOrderAtomic(orderId: string, packerUser: SessionUser) {
  const result = await prisma.order.updateMany({
    where: {
      id: orderId,
      status: OrderStatus.NEED_ASSEMBLY,
      payment_status: PaymentStatus.APPROVED,
      claimed_by_id: null,
    },
    data: {
      status: OrderStatus.IN_PROGRESS,
      claimed_by_id: packerUser.id,
      claimed_at: new Date(),
    },
  });

  if (result.count === 0) {
    return { claimed: false as const, order: null };
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  return { claimed: true as const, order };
}

/**
 * Mengembalikan pesanan IN_PROGRESS ke antrean NEED_ASSEMBLY.
 * Packer hanya bisa melepas klaim miliknya; Owner bisa override semua klaim.
 */
export async function releaseOrderClaim(orderId: string, user: SessionUser) {
  const result = await prisma.order.updateMany({
    where: {
      id: orderId,
      status: OrderStatus.IN_PROGRESS,
      ...(user.role === "OWNER" ? {} : { claimed_by_id: user.id }),
    },
    data: {
      status: OrderStatus.NEED_ASSEMBLY,
      claimed_by_id: null,
      claimed_at: null,
    },
  });

  if (result.count === 0) {
    throw new Error("Pesanan tidak sedang diklaim atau statusnya sudah berubah.");
  }

  return prisma.order.findUnique({ where: { id: orderId } });
}

export async function completePackingInTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  packerUser: SessionUser,
  qcPhotoUrl?: string | null
) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: {
      edition: {
        include: {
          items: { include: { raw_material: true } },
        },
      },
      stock_out_log: true,
    },
  });

  if (!order) throw new Error("Pesanan tidak ditemukan.");
  if (order.payment_status !== PaymentStatus.APPROVED) {
    throw new Error("Pembayaran pesanan belum diverifikasi / disetujui oleh Owner.");
  }

  if (
    packerUser.role === "PACKER" &&
    (order.status !== OrderStatus.IN_PROGRESS || order.claimed_by_id !== packerUser.id)
  ) {
    throw new Error("Ambil tugas ini terlebih dahulu sebelum menyelesaikan packing.");
  }

  if (!order.stock_deducted) {
    await deductOrderStockInTx(tx, orderId);
  }

  const { outerBox, outerBubble, airPillow } = await getConditionalMaterials(tx);
  const { requirements } = buildOrderRequirements({
    editionItems: order.edition.items,
    quantity: order.quantity,
    useOuterBox: order.use_outer_box,
    outerBoxMaterial: outerBox,
    outerBubbleMaterial: outerBubble,
    airPillowMaterial: airPillow,
  });

  const packedAt = new Date();

  if (!order.stock_out_log) {
    await tx.stockOutLog.create({
      data: {
        order_id: order.id,
        order_number: order.order_number,
        edition_name_snapshot: order.edition_name_snapshot,
        quantity: order.quantity,
        use_outer_box: order.use_outer_box,
        packed_by_id: packerUser.id,
        packed_by_name: packerUser.full_name,
        packed_at: packedAt,
        items: {
          create: requirements.map((req) => ({
            raw_material_id: req.raw_material.id,
            sku_code: req.raw_material.sku_code,
            material_name: req.raw_material.name,
            unit: req.raw_material.unit,
            qty_out: req.qty_needed,
          })),
        },
      },
    });
  }

  return tx.order.update({
    where: { id: order.id },
    data: {
      status: OrderStatus.READY_TO_SHIP,
      packed_at: packedAt,
      packed_by_id: packerUser.id,
      packed_by_name: packerUser.full_name,
      ...(qcPhotoUrl ? { qc_photo_url: qcPhotoUrl } : {}),
    },
  });
}

export interface ReturnedItemInput {
  raw_material_id: string;
  qty_to_restore: number;
}

export async function revertOrderStockInTx(
  tx: Prisma.TransactionClient,
  orderId: string,
  targetStatus: OrderStatus,
  returnedItems?: ReturnedItemInput[]
) {
  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order) throw new Error("Pesanan tidak ditemukan.");
  if (order.payment_status !== PaymentStatus.APPROVED && targetStatus !== OrderStatus.CANCELLED) {
    throw new Error("Pembayaran pesanan belum diverifikasi / disetujui oleh Owner.");
  }

  const isPackedOrShipped =
    order.status === OrderStatus.READY_TO_SHIP || order.status === OrderStatus.SHIPPED;

  // Jika pesanan sudah selesai packing (READY_TO_SHIP / SHIPPED), hanya kembalikan item utuh yang dicentang
  if (order.stock_deducted && isPackedOrShipped && Array.isArray(returnedItems)) {
    let restoredCost = 0;

    for (const item of returnedItems) {
      const qty = Number(item.qty_to_restore);
      if (!Number.isFinite(qty) || qty <= 0) continue;

      const mat = await tx.rawMaterial.findUnique({ where: { id: item.raw_material_id } });
      if (!mat) continue;

      const newBalance = Number((mat.current_stock + qty).toFixed(4));
      await tx.rawMaterial.update({
        where: { id: mat.id },
        data: { current_stock: newBalance },
      });

      await tx.stockLog.create({
        data: {
          raw_material_id: mat.id,
          order_id: order.id,
          change_qty: qty,
          balance_after: newBalance,
          reason: targetStatus === OrderStatus.RETURNED ? "ORDER_RETURN" : "ORDER_CANCEL_PARTIAL",
          notes: `Retur/Batal sebagian (${order.order_number}): ${mat.name} +${qty} ${mat.unit}`,
        },
      });

      restoredCost += qty * mat.cost_price;
    }

    return tx.order.update({
      where: { id: orderId },
      data: {
        status: targetStatus,
        hpp_snapshot: Math.max(0, Math.round(order.hpp_snapshot - restoredCost)),
        platform_fee: 0,
        net_profit: 0,
        reinvest_amount: 0,
        owner_take_amount: 0,
        claimed_by_id: null,
        claimed_at: null,
      },
    });
  }

  // Jika masih NEED_ASSEMBLY / IN_PROGRESS, kembalikan seluruh stok booking
  if (order.stock_deducted) {
    const bookingLogs = await tx.stockLog.findMany({
      where: {
        order_id: orderId,
        reason: { in: ["BOOKING_ORDER", "ORDER_ASSEMBLY"] },
      },
    });

    for (const log of bookingLogs) {
      const mat = await tx.rawMaterial.findUnique({ where: { id: log.raw_material_id } });
      if (!mat) continue;
      const restoreQty = Math.abs(log.change_qty);
      const newBalance = Number((mat.current_stock + restoreQty).toFixed(4));
      await tx.rawMaterial.update({
        where: { id: mat.id },
        data: { current_stock: newBalance },
      });
      await tx.stockLog.create({
        data: {
          raw_material_id: mat.id,
          order_id: order.id,
          change_qty: restoreQty,
          balance_after: newBalance,
          reason: "BOOKING_REVERT",
          notes: `Pengembalian stok dari ${order.order_number} (${targetStatus})`,
        },
      });
    }

    await tx.stockOutLog.deleteMany({ where: { order_id: orderId } });
  }

  return tx.order.update({
    where: { id: orderId },
    data: {
      status: targetStatus,
      stock_deducted: false,
      hpp_snapshot: 0,
      platform_fee: 0,
      net_profit: 0,
      reinvest_amount: 0,
      owner_take_amount: 0,
      assembled_at: null,
      claimed_by_id: null,
      claimed_at: null,
      packed_at: null,
      packed_by_id: null,
      packed_by_name: null,
      shipped_at: null,
    },
  });
}
