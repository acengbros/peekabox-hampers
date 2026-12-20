import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { OrderChannel, OrderStatus, PaymentStatus } from "@prisma/client";
import { getOuterBoxFeeSetting } from "@/lib/order-service";
import { formatRupiah } from "@/lib/bom";
import { BRAND_SLOGAN, resolveStoreName } from "@/lib/brand";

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
    const body = await req.json();
    const editionSlug = String(body.edition_slug || "");
    const quantity = Math.max(1, Number(body.quantity || 1));
    const useOuterBox = Boolean(body.use_outer_box);
    const senderName = String(body.sender_name || "").trim();
    const recipientName = String(body.recipient_name || "").trim();
    const recipientPhone = String(body.recipient_phone || "").trim();
    const shippingAddress = String(body.shipping_address || "").trim();
    const wishCardText = String(body.wish_card_text || "").trim();
    const specialNote = String(body.special_note || "").trim();
    const paymentProofUrl = sanitizePaymentProofUrl(body.payment_proof_url);

    if (!editionSlug || !senderName || !recipientName) {
      return NextResponse.json(
        { error: "Mohon lengkapi Nama Pengirim (From) dan Nama Penerima (To)." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const edition = await tx.edition.findUnique({ where: { slug: editionSlug } });
      if (!edition || !edition.is_active || edition.is_archived) {
        throw new Error("Edisi hampers tidak tersedia.");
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
          recipient_phone: recipientPhone || null,
          shipping_address: shippingAddress || null,
          wish_card_text: wishCardText || null,
          special_note: specialNote || null,
        },
      });

      const waSetting = await tx.appSetting.findUnique({ where: { key: "whatsapp_admin" } });
      const storeSetting = await tx.appSetting.findUnique({ where: { key: "store_name" } });
      const waNumber = (waSetting?.value || process.env.NEXT_PUBLIC_WHATSAPP_ADMIN || "6281234567890")
        .replace(/[^\d]/g, "");

      return { order, waNumber, storeName: resolveStoreName(storeSetting?.value) };
    });

    const lines = [
      `Halo Admin *${result.storeName}*! Saya baru saja pesan hampers via Form Web:`,
      `• No. Order: *${result.order.order_number}*`,
      `• Edisi: *${result.order.edition_name_snapshot}* (${result.order.quantity}x)`,
      `• Kardus Pelapis Luar (+Rp3.000): ${result.order.use_outer_box ? "Ya (+Pakai)" : "Tidak (Bubble Wrap 1m)"}`,
      `• Total Tagihan: *${formatRupiah(result.order.total_price)}*`,
      `• From: ${result.order.sender_name}`,
      `• To: ${result.order.recipient_name}`,
      result.order.recipient_phone ? `• HP Penerima: ${result.order.recipient_phone}` : null,
      result.order.shipping_address ? `• Alamat: ${result.order.shipping_address}` : null,
      result.order.wish_card_text ? `• Wish Card: "${result.order.wish_card_text}"` : null,
      `• Bukti Transfer: ${paymentProofUrl ? "Sudah diunggah di form web" : "Akan dikirim di chat ini"}`,
      ``,
      `Pesanan diterima dan menunggu verifikasi mutasi. Butuh bantuan langsung atau request khusus? Ketik \`Chat Admin\` di WhatsApp untuk terhubung dengan tim kami. (${result.storeName} — ${BRAND_SLOGAN})`,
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
