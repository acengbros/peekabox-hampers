import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parseShopeeSpreadsheet } from "@/lib/shopee-parser";
import { OrderChannel, OrderStatus, PaymentStatus } from "@prisma/client";
import { deductOrderStockInTx, getOuterBoxFeeSetting } from "@/lib/order-service";
import { getCurrentUser } from "@/lib/auth";
import { logActivity } from "@/lib/activity-log";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat mengimpor pesanan." }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    try {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!file || !(file instanceof File)) {
        return NextResponse.json({ error: "File CSV/Excel tidak ditemukan." }, { status: 400 });
      }

      const buffer = await file.arrayBuffer();
      const editions = await prisma.edition.findMany({
        select: { id: true, name: true, slug: true, selling_price: true },
        orderBy: { created_at: "asc" },
      });

      const rows = parseShopeeSpreadsheet(buffer, editions);
      const orderNumbers = rows.map((r) => r.order_number.trim()).filter(Boolean);
      const existingOrders = orderNumbers.length
        ? await prisma.order.findMany({
            where: { order_number: { in: orderNumbers } },
            select: { order_number: true },
          })
        : [];
      const existingSet = new Set(existingOrders.map((o) => o.order_number.trim().toUpperCase()));
      const annotatedRows = rows.map((r) => ({
        ...r,
        already_exists: existingSet.has(r.order_number.trim().toUpperCase()),
      }));
      const existingCount = annotatedRows.filter((r) => r.already_exists).length;

      return NextResponse.json({ rows: annotatedRows, editions, existingCount });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal membaca file Shopee.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }
  }

  try {
    const body = await req.json();
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const targetStatus =
      body.initial_status === OrderStatus.NEED_ASSEMBLY
        ? OrderStatus.NEED_ASSEMBLY
        : OrderStatus.PENDING_PAYMENT;

    let createdCount = 0;
    let skippedCount = 0;
    let alreadyExistsCount = 0;
    const errors: string[] = [];

    const incomingNumbers = rows
      .map((r: { order_number?: string }) => String(r?.order_number || "").trim())
      .filter(Boolean);
    const existingRows = incomingNumbers.length
      ? await prisma.order.findMany({
          where: { order_number: { in: incomingNumbers } },
          select: { order_number: true },
        })
      : [];
    const existingSet = new Set(existingRows.map((o) => o.order_number.trim().toUpperCase()));
    const seenBatch = new Set<string>();

    for (const row of rows) {
      const orderNumber = String(row.order_number || "").trim();
      const editionId = String(row.matched_edition_id || "");
      if (!orderNumber || !editionId) {
        skippedCount++;
        continue;
      }

      const normalizedOrderKey = orderNumber.toUpperCase();
      if (existingSet.has(normalizedOrderKey) || seenBatch.has(normalizedOrderKey)) {
        skippedCount++;
        alreadyExistsCount++;
        continue;
      }
      seenBatch.add(normalizedOrderKey);

      try {
        await prisma.$transaction(async (tx) => {
          const edition = await tx.edition.findUnique({ where: { id: editionId } });
          if (!edition) throw new Error(`Edisi tidak ditemukan untuk ${orderNumber}`);

          const qty = Math.max(1, Number(row.quantity || 1));
          const useOuterBox = Boolean(row.detected_outer_box);
          const feePerUnit = await getOuterBoxFeeSetting(tx);
          const outerBoxFee = useOuterBox ? feePerUnit * qty : 0;
          const totalFromShopee = Number(row.total_price || 0);
          const totalPrice =
            totalFromShopee > 0 ? totalFromShopee : edition.selling_price * qty + outerBoxFee;

          const created = await tx.order.create({
            data: {
              order_number: orderNumber,
              channel: OrderChannel.SHOPEE,
              status: OrderStatus.PENDING_PAYMENT,
              edition_id: edition.id,
              edition_name_snapshot: edition.name,
              quantity: qty,
              use_outer_box: useOuterBox,
              outer_box_fee: outerBoxFee,
              unit_price: edition.selling_price,
              total_price: totalPrice,
              sender_name: row.sender_name ? String(row.sender_name) : "Shopee Customer",
              recipient_name: String(row.recipient_name || "Pembeli Shopee"),
              recipient_phone: row.recipient_phone ? String(row.recipient_phone) : null,
              shipping_address: row.shipping_address ? String(row.shipping_address) : null,
              courier: row.courier ? String(row.courier) : null,
              tracking_number: row.tracking_number ? String(row.tracking_number) : null,
              wish_card_text: row.buyer_notes ? String(row.buyer_notes) : null,
              buyer_notes: row.buyer_notes ? String(row.buyer_notes) : null,
              special_note: row.special_note ? String(row.special_note) : null,
              payment_status:
                targetStatus === OrderStatus.NEED_ASSEMBLY
                  ? PaymentStatus.APPROVED
                  : PaymentStatus.PENDING_VERIFICATION,
              ...(targetStatus === OrderStatus.NEED_ASSEMBLY
                ? { payment_reviewed_by: user.id, payment_reviewed_at: new Date() }
                : {}),
            },
          });

          if (targetStatus === OrderStatus.NEED_ASSEMBLY) {
            await deductOrderStockInTx(tx, created.id);
          }
        });
        createdCount++;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Error tidak diketahui";
        errors.push(`${orderNumber}: ${msg}`);
      }
    }

    if (createdCount > 0) {
      await logActivity({
        actorId: user.id,
        actorName: user.full_name,
        actorRole: user.role,
        action: "IMPORT_ORDERS",
        entityType: "ORDER",
        description: `Mengimpor ${createdCount} pesanan Shopee baru${alreadyExistsCount > 0 ? ` (${alreadyExistsCount} duplikat dilewati)` : ""}.`,
      });
    }

    return NextResponse.json({ createdCount, skippedCount, alreadyExistsCount, errors });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal mengimpor pesanan.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
