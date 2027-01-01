import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { OrderChannel, OrderStatus, PaymentStatus } from "@prisma/client";
import { getOuterBoxFeeSetting } from "@/lib/order-service";
import { computeEditionMetrics, formatRupiah } from "@/lib/bom";
import { BRAND_SLOGAN, isStoreComingSoon, resolveAdminWaNumber, resolveStoreName } from "@/lib/brand";

function sanitizePaymentProofUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed;
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const comingSoonSetting = await prisma.appSetting.findUnique({
      where: { key: "store_coming_soon" },
    });
    if (isStoreComingSoon(comingSoonSetting?.value)) {
      return NextResponse.json(
        {
          error: "Toko sedang dalam mode Segera Buka. Pemesanan belum dibuka saat ini.",
          code: "STORE_COMING_SOON",
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const editionSlug = String(body.edition_slug || "").trim();
    const rawQty = Number(body.quantity ?? 1);
    const quantity = Number.isInteger(rawQty) ? rawQty : Math.floor(rawQty);
    const useOuterBox = Boolean(body.use_outer_box);
    const senderName = String(body.sender_name || "").trim();
    const recipientName = String(body.recipient_name || "").trim();
    const recipientPhone = String(body.recipient_phone || "").trim();
    const shippingAddress = String(body.shipping_address || "").trim();
    const wishCardText = String(body.wish_card_text || "").trim();
    const specialNote = String(body.special_note || "").trim();
    const paymentProofUrl = sanitizePaymentProofUrl(body.payment_proof_url);

    const fieldErrors: Record<string, string> = {};
    if (!editionSlug) {
      fieldErrors.edition_slug = "Pilih edisi hampers terlebih dahulu.";
    }
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
      fieldErrors.quantity = "Jumlah paket minimal 1 dan maksimal 50.";
    }
    if (!senderName) {
      fieldErrors.sender_name = "Nama pengirim wajib diisi.";
    }
    if (!recipientName) {
      fieldErrors.recipient_name = "Nama penerima wajib diisi.";
    }
    const phoneDigits = recipientPhone.replace(/[^\d]/g, "");
    if (!recipientPhone || phoneDigits.length < 8 || phoneDigits.length > 16) {
      fieldErrors.recipient_phone = "No. WhatsApp / HP penerima wajib diisi (8–16 digit).";
    }
    if (!shippingAddress || shippingAddress.length < 8) {
      fieldErrors.shipping_address = "Alamat lengkap penerima wajib diisi (minimal 8 karakter).";
    }
    if (wishCardText.length > 180) {
      fieldErrors.wish_card_text = "Pesan wish card maksimal 180 karakter.";
    }

    const firstError = Object.values(fieldErrors)[0];
    if (firstError) {
      return NextResponse.json({ error: firstError, fieldErrors }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const edition = await tx.edition.findUnique({
        where: { slug: editionSlug },
        include: { items: { include: { raw_material: true } } },
      });
      if (!edition || !edition.is_active || edition.is_archived) {
        throw new Error("Edisi hampers tidak tersedia.");
      }

      const metrics = computeEditionMetrics(edition);
      if (metrics.maxStock > 0 && quantity > metrics.maxStock) {
        throw new Error(`Maaf, stok ready tersisa ${metrics.maxStock} paket.`);
      }

      const feePerUnit = await getOuterBoxFeeSetting(tx);
      const outerBoxFee = useOuterBox ? feePerUnit * quantity : 0;
      const totalPrice = edition.selling_price * quantity + outerBoxFee;
      const orderNumber = `WEB-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(
        1000 + Math.random() * 9000
      )}`;

      // Server selalu mengunci pesanan publik ke PENDING_PAYMENT + PENDING_VERIFICATION
      const order = await tx.order.create({
        data: {
          order_number: orderNumber,
          channel: OrderChannel.WHATSAPP_WEB,
          status: OrderStatus.PENDING_PAYMENT,
          payment_status: PaymentStatus.PENDING_VERIFICATION,
          payment_proof_url: paymentProofUrl,
          edition_id: edition.id,
          edition_name_snapshot: edition.name,
          quantity,
          use_outer_box: useOuterBox,
          outer_box_fee: outerBoxFee,
          unit_price: edition.selling_price,
          total_price: totalPrice,
          sender_name: senderName,
          recipient_name: recipientName,
          recipient_phone: recipientPhone,
          shipping_address: shippingAddress,
          wish_card_text: wishCardText || null,
          special_note: specialNote || null,
        },
      });

      const waSetting = await tx.appSetting.findUnique({ where: { key: "whatsapp_admin" } });
      const storeSetting = await tx.appSetting.findUnique({ where: { key: "store_name" } });
      const waNumber = resolveAdminWaNumber(
        waSetting?.value || process.env.NEXT_PUBLIC_WHATSAPP_ADMIN
      );

      return { order, waNumber, feePerUnit, storeName: resolveStoreName(storeSetting?.value) };
    });

    const lines = [
      `Halo Admin *${result.storeName}*! Saya baru saja pesan hampers via Form Web:`,
      `• No. Order: *${result.order.order_number}*`,
      `• Edisi: *${result.order.edition_name_snapshot}* (${result.order.quantity}x)`,
      `• Kardus Pelapis Luar (+${formatRupiah(result.feePerUnit)}/paket): ${result.order.use_outer_box ? "Ya (+Pakai)" : "Tidak (Bubble Wrap 1m)"}`,
      `• Estimasi Subtotal Produk: *${formatRupiah(result.order.total_price)}* (Belum termasuk ongkir)`,
      `• From: ${result.order.sender_name}`,
      `• To: ${result.order.recipient_name}`,
      `• HP Penerima: ${result.order.recipient_phone}`,
      `• Alamat: ${result.order.shipping_address}`,
      result.order.wish_card_text ? `• Wish Card: "${result.order.wish_card_text}"` : null,
      result.order.special_note ? `• Catatan: ${result.order.special_note}` : null,
      ``,
      `Mohon konfirmasi total tagihan + ongkirnya ya Admin, nanti saya bayar via QRIS dan kirim bukti transfer di chat ini. (${result.storeName} — ${BRAND_SLOGAN})`,
    ]
      .filter(Boolean)
      .join("\n");

    const whatsappUrl = `https://wa.me/${result.waNumber}?text=${encodeURIComponent(lines)}`;

    return NextResponse.json(
      {
        order: result.order,
        whatsappUrl,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal mengirim pesanan.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
