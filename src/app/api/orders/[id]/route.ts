import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import {
  claimOrderAtomic,
  completePackingInTx,
  deductOrderStockInTx,
  releaseOrderClaim,
  revertOrderStockInTx,
} from "@/lib/order-service";
import { getOfficialOwnerIds, getSessionAccessState } from "@/lib/auth";
import { logActivity } from "@/lib/activity-log";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await getSessionAccessState();
  if (!access.ok) {
    const status = access.reason === "UNAUTHENTICATED" ? 401 : 403;
    return NextResponse.json({ error: access.message, code: access.reason }, { status });
  }
  const user = access.user;

  const { id } = await context.params;
  const owner = user.role === "OWNER";

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      claimed_by: { select: { id: true, username: true, full_name: true } },
      edition: {
        include: {
          items: { include: { raw_material: true } },
        },
      },
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({
    order: {
      ...order,
      unit_price: owner ? order.unit_price : null,
      total_price: owner ? order.total_price : null,
      outer_box_fee: owner ? order.outer_box_fee : null,
      hpp_snapshot: owner ? order.hpp_snapshot : null,
      edition: {
        ...order.edition,
        selling_price: owner ? order.edition.selling_price : 0,
        items: order.edition.items.map((it) => ({
          ...it,
          raw_material: {
            ...it.raw_material,
            cost_price: owner ? it.raw_material.cost_price : null,
          },
        })),
      },
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await getSessionAccessState();
  if (!access.ok) {
    const status = access.reason === "UNAUTHENTICATED" ? 401 : 403;
    return NextResponse.json({ error: access.message, code: access.reason }, { status });
  }
  const user = access.user;

  const { id } = await context.params;
  const owner = user.role === "OWNER";

  try {
    const body = await req.json();

    // 1. Atomic Claim ("Ambil Packing")
    if (body.action === "CLAIM") {
      const claimResult = await claimOrderAtomic(id, user);
      if (!claimResult.claimed) {
        return NextResponse.json(
          {
            error: "Pesanan ini baru saja diambil oleh packer lain",
            code: "ALREADY_CLAIMED",
          },
          { status: 409 }
        );
      }
      await logActivity({
        actorId: user.id,
        actorName: user.full_name,
        actorRole: user.role,
        action: "CLAIM_ORDER",
        entityType: "ORDER",
        entityId: id,
        description: `Mengambil tugas packing pesanan ${claimResult.order?.order_number || id}.`,
      });
      return NextResponse.json({ order: claimResult.order });
    }

    // 2. Release Claim ("Lepas Tugas" oleh Packer sendiri / Override "Reset / Lepas Claim" oleh Owner)
    if (body.action === "RELEASE") {
      const released = await releaseOrderClaim(id, user);
      await logActivity({
        actorId: user.id,
        actorName: user.full_name,
        actorRole: user.role,
        action: "RELEASE_ORDER",
        entityType: "ORDER",
        entityId: id,
        description: `Melepas klaim pesanan ${released?.order_number || id}.`,
      });
      return NextResponse.json({ order: released });
    }

    const targetStatus = body.status as OrderStatus | undefined;

    if (!owner && targetStatus !== OrderStatus.READY_TO_SHIP) {
      return NextResponse.json(
        { error: "Akun Packer hanya dapat mengambil, melepas, atau menyelesaikan packing." },
        { status: 403 }
      );
    }

    let isOfficialOwner = false;
    if (owner && targetStatus === OrderStatus.CANCELLED) {
      const officialOwnerIds = await getOfficialOwnerIds();
      isOfficialOwner = officialOwnerIds.includes(user.id);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { id } });
      if (!existing) throw new Error("Pesanan tidak ditemukan.");

      if (
        owner &&
        (body.tracking_number !== undefined ||
          body.courier !== undefined ||
          body.wish_card_text !== undefined ||
          body.special_note !== undefined ||
          body.deadline_at !== undefined ||
          body.is_printed !== undefined)
      ) {
        await tx.order.update({
          where: { id },
          data: {
            tracking_number:
              body.tracking_number !== undefined
                ? body.tracking_number
                  ? String(body.tracking_number).trim()
                  : null
                : undefined,
            courier:
              body.courier !== undefined
                ? body.courier
                  ? String(body.courier).trim()
                  : null
                : undefined,
            wish_card_text:
              body.wish_card_text !== undefined
                ? body.wish_card_text
                  ? String(body.wish_card_text).trim()
                  : null
                : undefined,
            special_note:
              body.special_note !== undefined
                ? body.special_note
                  ? String(body.special_note).trim()
                  : null
                : undefined,
            deadline_at:
              body.deadline_at !== undefined
                ? body.deadline_at
                  ? new Date(body.deadline_at)
                  : null
                : undefined,
            is_printed:
              body.is_printed !== undefined ? Boolean(body.is_printed) : undefined,
          },
        });
      }

      if (!targetStatus || targetStatus === existing.status) {
        return tx.order.findUnique({ where: { id } });
      }

      if (targetStatus === OrderStatus.NEED_ASSEMBLY && !existing.stock_deducted) {
        return deductOrderStockInTx(tx, id);
      }

      if (targetStatus === OrderStatus.READY_TO_SHIP) {
        const qcPhoto = body.qc_photo_url ? String(body.qc_photo_url).trim() : null;
        return completePackingInTx(tx, id, user, qcPhoto);
      }

      if (
        targetStatus === OrderStatus.CANCELLED &&
        existing.payment_status === PaymentStatus.PENDING_VERIFICATION
      ) {
        if (!isOfficialOwner) {
          throw new Error(
            "FORBIDDEN: Hanya 2 Owner resmi yang dapat membatalkan pesanan Menunggu Verifikasi."
          );
        }
        const cancelReason =
          String(body.reason || "").trim() || "Dibatalkan sebelum verifikasi pembayaran";
        return tx.order.update({
          where: { id },
          data: {
            status: OrderStatus.CANCELLED,
            payment_status: PaymentStatus.REJECTED,
            payment_reviewed_by: user.id,
            payment_reviewed_at: new Date(),
            payment_reject_reason: cancelReason,
            hpp_snapshot: 0,
            platform_fee: 0,
            net_profit: 0,
            reinvest_amount: 0,
            owner_take_amount: 0,
            claimed_by_id: null,
            claimed_at: null,
          },
        });
      }

      if (
        targetStatus === OrderStatus.CANCELLED ||
        targetStatus === OrderStatus.RETURNED ||
        (targetStatus === OrderStatus.PENDING_PAYMENT && existing.stock_deducted)
      ) {
        return revertOrderStockInTx(tx, id, targetStatus, body.returned_items);
      }

      if (targetStatus === OrderStatus.SHIPPED && !existing.stock_deducted) {
        await deductOrderStockInTx(tx, id);
      }

      return tx.order.update({
        where: { id },
        data: {
          status: targetStatus,
          shipped_at: targetStatus === OrderStatus.SHIPPED ? new Date() : existing.shipped_at,
        },
      });
    });

    if (updated) {
      const rejectedFromPending =
        updated.status === OrderStatus.CANCELLED &&
        updated.payment_status === PaymentStatus.REJECTED;
      await logActivity({
        actorId: user.id,
        actorName: user.full_name,
        actorRole: user.role,
        action: rejectedFromPending ? "REJECT_PAYMENT" : "UPDATE_ORDER_STATUS",
        entityType: "ORDER",
        entityId: id,
        description: rejectedFromPending
          ? `Membatalkan & menolak pembayaran pesanan ${updated.order_number} oleh ${user.full_name} (Alasan: ${updated.payment_reject_reason || "-"}).`
          : `Memperbarui pesanan ${updated.order_number} (status: ${updated.status}).`,
      });
    }

    return NextResponse.json({ order: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memperbarui status pesanan.";
    const status = msg.startsWith("FORBIDDEN:") ? 403 : 400;
    return NextResponse.json({ error: msg.replace(/^FORBIDDEN:\s*/, "") }, { status });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await getSessionAccessState();
  if (!access.ok) {
    const status = access.reason === "UNAUTHENTICATED" ? 401 : 403;
    return NextResponse.json({ error: access.message, code: access.reason }, { status });
  }
  const user = access.user;
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat menghapus pesanan." }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    const deletedOrderNumber = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { id } });
      if (!existing) throw new Error("Pesanan tidak ditemukan.");
      if (existing.stock_deducted) {
        await revertOrderStockInTx(tx, id, OrderStatus.CANCELLED);
      }
      await tx.order.delete({ where: { id } });
      return existing.order_number;
    });
    await logActivity({
      actorId: user.id,
      actorName: user.full_name,
      actorRole: user.role,
      action: "DELETE_ORDER",
      entityType: "ORDER",
      entityId: id,
      description: `Menghapus pesanan ${deletedOrderNumber}.`,
    });
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal menghapus pesanan.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
