import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { getOfficialOwnerIds, getSessionAccessState } from "@/lib/auth";
import { deductOrderStockInTx, revertOrderStockInTx } from "@/lib/order-service";
import { logActivity } from "@/lib/activity-log";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const access = await getSessionAccessState();
  if (!access.ok) {
    const status = access.reason === "UNAUTHENTICATED" ? 401 : 403;
    return NextResponse.json({ error: access.message, code: access.reason }, { status });
  }
  const user = access.user;

  if (user.role !== "OWNER") {
    return NextResponse.json(
      { error: "Akses ditolak. Hanya 2 Owner resmi yang dapat memverifikasi pembayaran." },
      { status: 403 }
    );
  }

  const officialOwnerIds = await getOfficialOwnerIds();
  if (!officialOwnerIds.includes(user.id)) {
    return NextResponse.json(
      { error: "Akses ditolak. Akun tidak termasuk dalam 2 Owner resmi." },
      { status: 403 }
    );
  }

  const { id } = await context.params;

  try {
    const body = await req.json();
    const decision = String(body.decision || "").toUpperCase();
    const reason = String(body.reason || "").trim();

    if (decision !== "APPROVE" && decision !== "REJECT") {
      return NextResponse.json(
        { error: "Keputusan verifikasi tidak valid (gunakan APPROVE atau REJECT)." },
        { status: 400 }
      );
    }

    const finalRejectReason = reason || "Dibatalkan / Ditolak oleh Owner";

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({ where: { id } });
      if (!existing) throw new Error("Pesanan tidak ditemukan.");

      if (decision === "APPROVE") {
        await tx.order.update({
          where: { id },
          data: {
            payment_status: PaymentStatus.APPROVED,
            payment_reviewed_by: user.id,
            payment_reviewed_at: new Date(),
            payment_reject_reason: null,
          },
        });

        if (existing.status === OrderStatus.PENDING_PAYMENT && !existing.stock_deducted) {
          return deductOrderStockInTx(tx, id);
        }

        return tx.order.findUnique({ where: { id } });
      }

      // REJECT / Batalkan langsung (termasuk dari PENDING_VERIFICATION tanpa bukti transfer)
      if (existing.stock_deducted) {
        await revertOrderStockInTx(tx, id, OrderStatus.CANCELLED);
      }

      return tx.order.update({
        where: { id },
        data: {
          status: OrderStatus.CANCELLED,
          payment_status: PaymentStatus.REJECTED,
          payment_reviewed_by: user.id,
          payment_reviewed_at: new Date(),
          payment_reject_reason: finalRejectReason,
          hpp_snapshot: 0,
          platform_fee: 0,
          net_profit: 0,
          reinvest_amount: 0,
          owner_take_amount: 0,
          claimed_by_id: null,
          claimed_at: null,
        },
      });
    });

    if (updated) {
      await logActivity({
        actorId: user.id,
        actorName: user.full_name,
        actorRole: user.role,
        action: decision === "APPROVE" ? "APPROVE_PAYMENT" : "REJECT_PAYMENT",
        entityType: "ORDER",
        entityId: updated.id,
        description:
          decision === "APPROVE"
            ? `Menyetujui pembayaran (Lunas) pesanan ${updated.order_number} oleh ${user.full_name}.`
            : `Membatalkan & menolak pembayaran pesanan ${updated.order_number} oleh ${user.full_name} (Alasan: ${finalRejectReason}).`,
      });
    }

    return NextResponse.json({ order: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memverifikasi pembayaran.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
