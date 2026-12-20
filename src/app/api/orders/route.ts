import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { OrderChannel, OrderStatus, PaymentStatus } from "@prisma/client";
import { deductOrderStockInTx, getOuterBoxFeeSetting } from "@/lib/order-service";
import { getCurrentUser, getSessionAccessState } from "@/lib/auth";
import { logActivity } from "@/lib/activity-log";
import {
  AIR_PILLOW_SKU,
  buildOrderRequirements,
  OUTER_BOX_SKU,
  OUTER_BUBBLE_SKU,
} from "@/lib/bom";

export async function GET(req: NextRequest) {
  const access = await getSessionAccessState();
  if (!access.ok) {
    const status = access.reason === "UNAUTHENTICATED" ? 401 : 403;
    return NextResponse.json({ error: access.message, code: access.reason }, { status });
  }
  const user = access.user;

  const owner = user.role === "OWNER";
  const statusParam = req.nextUrl.searchParams.get("status");

  const [orders, outerBox, outerBubble, airPillow] = await Promise.all([
    prisma.order.findMany({
      where: !owner
        ? {
            payment_status: PaymentStatus.APPROVED,
            OR: [
              { status: OrderStatus.NEED_ASSEMBLY, claimed_by_id: null },
              { status: OrderStatus.IN_PROGRESS, claimed_by_id: user.id },
            ],
          }
        : statusParam && statusParam !== "ALL"
          ? { status: statusParam as OrderStatus }
          : undefined,
      include: {
        claimed_by: { select: { id: true, username: true, full_name: true } },
        edition: {
          include: {
            items: { include: { raw_material: true } },
          },
        },
      },
      orderBy: owner
        ? { created_at: "desc" }
        : [{ created_at: "asc" }],
    }),
    prisma.rawMaterial.findUnique({ where: { sku_code: OUTER_BOX_SKU } }),
    prisma.rawMaterial.findUnique({ where: { sku_code: OUTER_BUBBLE_SKU } }),
    prisma.rawMaterial.findUnique({ where: { sku_code: AIR_PILLOW_SKU } }),
  ]);

  // Untuk Packer: urutkan deadline terdekat (non-null paling atas)
  const sortedOrders = owner
    ? orders
    : [...orders].sort((a, b) => {
        const da = a.deadline_at ? a.deadline_at.getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.deadline_at ? b.deadline_at.getTime() : Number.MAX_SAFE_INTEGER;
        if (da !== db) return da - db;
        return a.created_at.getTime() - b.created_at.getTime();
      });

  const payload = sortedOrders.map((o) => {
    const { requirements } = buildOrderRequirements({
      editionItems: o.edition.items,
      quantity: o.quantity,
      useOuterBox: o.use_outer_box,
      outerBoxMaterial: outerBox,
      outerBubbleMaterial: outerBubble,
      airPillowMaterial: airPillow,
    });

    return {
      id: o.id,
      order_number: o.order_number,
      channel: o.channel,
      status: o.status,
      edition_id: o.edition_id,
      edition_name_snapshot: o.edition_name_snapshot,
      quantity: o.quantity,
      use_outer_box: o.use_outer_box,
      outer_box_fee: owner ? o.outer_box_fee : null,
      unit_price: owner ? o.unit_price : null,
      total_price: owner ? o.total_price : null,
      hpp_snapshot: owner ? o.hpp_snapshot : null,
      order_source: owner ? o.order_source : null,
      platform_fee: owner ? o.platform_fee : null,
      net_profit: owner ? o.net_profit : null,
      reinvest_amount: owner ? o.reinvest_amount : null,
      owner_take_amount: owner ? o.owner_take_amount : null,
      sender_name: o.sender_name,
      recipient_name: o.recipient_name,
      recipient_phone: o.recipient_phone,
      shipping_address: o.shipping_address,
      courier: o.courier,
      tracking_number: o.tracking_number,
      wish_card_text: o.wish_card_text,
      buyer_notes: o.buyer_notes,
      special_note: o.special_note,
      qc_photo_url: o.qc_photo_url,
      payment_proof_url: owner ? o.payment_proof_url : null,
      payment_status: o.payment_status,
      payment_reviewed_by: owner ? o.payment_reviewed_by : null,
      payment_reviewed_at: owner ? o.payment_reviewed_at : null,
      payment_reject_reason: owner ? o.payment_reject_reason : null,
      is_printed: o.is_printed,
      stock_deducted: o.stock_deducted,
      deadline_at: o.deadline_at,
      claimed_by_id: o.claimed_by_id,
      claimed_by_username: o.claimed_by?.username ?? null,
      claimed_by_name: o.claimed_by?.full_name ?? null,
      claimed_at: o.claimed_at,
      packed_at: o.packed_at,
      packed_by_name: o.packed_by_name,
      created_at: o.created_at,
      checklist_items: requirements.map((r) => ({
        raw_material_id: r.raw_material.id,
        sku_code: r.raw_material.sku_code,
        name: r.raw_material.name,
        category: r.raw_material.category,
        unit: r.raw_material.unit,
        stock_type: r.raw_material.stock_type,
        qty_needed: r.qty_needed,
        source: r.source,
      })),
    };
  });

  return NextResponse.json({ orders: payload, role: user.role });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json(
      { error: "Hanya Owner yang dapat membuat pesanan baru." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const editionId = String(body.edition_id || "");
    const quantity = Math.max(1, Number(body.quantity || 1));
    const useOuterBox = Boolean(body.use_outer_box);
    const channel = (body.channel as OrderChannel) || OrderChannel.MANUAL;
    const initialStatus =
      body.status === OrderStatus.PENDING_PAYMENT
        ? OrderStatus.PENDING_PAYMENT
        : OrderStatus.NEED_ASSEMBLY;

    const senderName = String(body.sender_name || "").trim();
    const recipientName = String(body.recipient_name || "").trim();

    if (!editionId || !senderName || !recipientName) {
      return NextResponse.json(
        { error: "Edisi, Nama Pengirim (From), dan Nama Penerima (To) wajib diisi." },
        { status: 400 }
      );
    }

    const order = await prisma.$transaction(async (tx) => {
      const edition = await tx.edition.findUnique({ where: { id: editionId } });
      if (!edition) throw new Error("Edisi hampers tidak ditemukan.");

      const feePerUnit = await getOuterBoxFeeSetting(tx);
      const outerBoxFee = useOuterBox ? feePerUnit * quantity : 0;
      const unitPrice = edition.selling_price;
      const totalPrice = unitPrice * quantity + outerBoxFee;

      const orderNumber =
        String(body.order_number || "").trim() ||
        `MNL-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(
          100 + Math.random() * 900
        )}`;

      const created = await tx.order.create({
        data: {
          order_number: orderNumber,
          channel,
          status: OrderStatus.PENDING_PAYMENT,
          edition_id: edition.id,
          edition_name_snapshot: edition.name,
          quantity,
          use_outer_box: useOuterBox,
          outer_box_fee: outerBoxFee,
          unit_price: unitPrice,
          total_price: totalPrice,
          sender_name: senderName,
          recipient_name: recipientName,
          recipient_phone: body.recipient_phone ? String(body.recipient_phone).trim() : null,
          shipping_address: body.shipping_address ? String(body.shipping_address).trim() : null,
          courier: body.courier ? String(body.courier).trim() : null,
          tracking_number: body.tracking_number ? String(body.tracking_number).trim() : null,
          wish_card_text: body.wish_card_text ? String(body.wish_card_text).trim() : null,
          buyer_notes: body.buyer_notes ? String(body.buyer_notes).trim() : null,
          special_note: body.special_note ? String(body.special_note).trim() : null,
          deadline_at: body.deadline_at ? new Date(body.deadline_at) : null,
          payment_status:
            initialStatus === OrderStatus.NEED_ASSEMBLY
              ? PaymentStatus.APPROVED
              : PaymentStatus.PENDING_VERIFICATION,
          ...(initialStatus === OrderStatus.NEED_ASSEMBLY
            ? { payment_reviewed_by: user.id, payment_reviewed_at: new Date() }
            : {}),
        },
      });

      if (initialStatus === OrderStatus.NEED_ASSEMBLY) {
        return deductOrderStockInTx(tx, created.id);
      }

      return created;
    });

    await logActivity({
      actorId: user.id,
      actorName: user.full_name,
      actorRole: user.role,
      action: "CREATE_ORDER",
      entityType: "ORDER",
      entityId: order.id,
      description: `Membuat pesanan ${order.order_number} (${order.edition_name_snapshot} × ${order.quantity}).`,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal membuat pesanan.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
