import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  extractStorageObjectPath,
  getSupabaseAdminClient,
  PAYMENT_PROOFS_BUCKET,
  requireOfficialOwner,
  resolveArchivePeriod,
  type ArchivePeriodInput,
} from "@/lib/archive";
import { logActivity } from "@/lib/activity-log";

export async function POST(req: NextRequest) {
  const guard = await requireOfficialOwner();
  if (!guard.ok) return guard.response;
  const user = guard.user;

  try {
    const body = (await req.json()) as ArchivePeriodInput & {
      confirmText?: string;
      includeActivityLogs?: boolean;
    };

    if (String(body.confirmText || "").trim() !== "HAPUS") {
      return NextResponse.json(
        { error: "Konfirmasi tidak valid. Ketik tepat kata HAPUS untuk melanjutkan." },
        { status: 400 }
      );
    }

    const includeActivityLogs = Boolean(body.includeActivityLogs);
    const period = resolveArchivePeriod(body);
    const dateWhere =
      period.start && period.end ? { gte: period.start, lte: period.end } : undefined;

    // Hanya hapus pesanan yang sudah final (REJECTED atau SHIPPED / CANCELLED / RETURNED).
    // Jangan sentuh PENDING_VERIFICATION atau pesanan yang belum selesai packing.
    const eligibleOrders = await prisma.order.findMany({
      where: {
        ...(dateWhere ? { created_at: dateWhere } : {}),
        OR: [
          { payment_status: PaymentStatus.REJECTED },
          {
            AND: [
              { payment_status: { not: PaymentStatus.PENDING_VERIFICATION } },
              {
                status: {
                  in: [OrderStatus.SHIPPED, OrderStatus.CANCELLED, OrderStatus.RETURNED],
                },
              },
            ],
          },
        ],
      },
      select: {
        id: true,
        payment_proof_url: true,
      },
    });

    const eligibleIds = eligibleOrders.map((o) => o.id);
    const proofPaths = eligibleOrders
      .map((o) => extractStorageObjectPath(o.payment_proof_url || "", PAYMENT_PROOFS_BUCKET))
      .filter((p): p is string => Boolean(p));

    // Hapus screenshot dari bucket payment-proofs di Supabase Storage (per batch 100)
    let storageDeleted = 0;
    const supabase = getSupabaseAdminClient();
    if (supabase && proofPaths.length > 0) {
      for (let i = 0; i < proofPaths.length; i += 100) {
        const chunk = proofPaths.slice(i, i + 100);
        const { error, data } = await supabase.storage
          .from(PAYMENT_PROOFS_BUCKET)
          .remove(chunk);
        if (!error) {
          storageDeleted += data?.length ?? chunk.length;
        }
      }
    }

    const deletedOrdersResult =
      eligibleIds.length > 0
        ? await prisma.order.deleteMany({
            where: { id: { in: eligibleIds } },
          })
        : { count: 0 };

    // Hapus activity_logs periode tersebut HANYA jika includeActivityLogs = true
    let logsDeleted = 0;
    let logPurgeNotice: string | null = null;
    if (includeActivityLogs) {
      try {
        logsDeleted = await prisma.$transaction(async (tx) => {
          await tx.$executeRawUnsafe("SET LOCAL peekaboox.allow_archive_purge = 'on'");
          const res = await tx.activityLog.deleteMany({
            where: dateWhere ? { created_at: dateWhere } : undefined,
          });
          return res.count;
        });
      } catch {
        logPurgeNotice =
          "Log aktivitas dilindungi trigger append-only. Jalankan ulang prisma/sql/security_access_control.sql bila ingin mengaktifkan purge log arsip.";
      }
    }

    await logActivity({
      actorId: user.id,
      actorName: user.full_name,
      actorRole: user.role,
      action: "PURGE_ARCHIVE",
      entityType: "ARCHIVE",
      entityId: period.fileSlug,
      description: `Menghapus arsip periode ${period.label}: ${deletedOrdersResult.count} pesanan final, ${storageDeleted} screenshot, ${logsDeleted} log aktivitas.`,
    });

    return NextResponse.json({
      ok: true,
      ordersDeleted: deletedOrdersResult.count,
      storageDeleted,
      logsDeleted,
      logPurgeNotice,
    });
  } catch (err: unknown) {
    console.error("Archive purge error:", err);
    const msg = err instanceof Error ? err.message : "Gagal menghapus arsip lama.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
