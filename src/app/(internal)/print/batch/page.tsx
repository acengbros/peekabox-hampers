import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  AIR_PILLOW_SKU,
  buildOrderRequirements,
  formatQty,
  OUTER_BOX_SKU,
  OUTER_BUBBLE_SKU,
} from "@/lib/bom";
import { BRAND_SLOGAN, BRAND_TITLE, resolveStoreName } from "@/lib/brand";
import PrintToolbar from "@/components/PrintToolbar";

export const dynamic = "force-dynamic";

export default async function BatchPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; ids?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const sp = await searchParams;
  const type = sp.type === "packing-slip" ? "packing-slip" : "wish-card";
  const ids = (sp.ids || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (ids.length === 0) notFound();

  const [orders, outerBox, outerBubble, airPillow, storeSetting] = await Promise.all([
    prisma.order.findMany({
      where: { id: { in: ids } },
      include: {
        edition: {
          include: {
            items: { include: { raw_material: true } },
          },
        },
      },
      orderBy: { created_at: "asc" },
    }),
    prisma.rawMaterial.findUnique({ where: { sku_code: OUTER_BOX_SKU } }),
    prisma.rawMaterial.findUnique({ where: { sku_code: OUTER_BUBBLE_SKU } }),
    prisma.rawMaterial.findUnique({ where: { sku_code: AIR_PILLOW_SKU } }),
    prisma.appSetting.findUnique({ where: { key: "store_name" } }),
  ]);

  if (orders.length === 0) notFound();

  const isWishCard = type === "wish-card";
  const storeName = resolveStoreName(storeSetting?.value);

  return (
    <div className="min-h-screen bg-[#FFF5F8]">
      <PrintToolbar
        title={
          isWishCard
            ? `Cetak Massal Wish Card (${orders.length} label)`
            : `Cetak Massal Slip Packing A6 (${orders.length} slip)`
        }
        subtitle={
          isWishCard
            ? "Ukuran 50mm x 30mm • 1 label per stiker termal (Hitam-Putih murni)"
            : "Ukuran 100mm x 150mm (A6) • 1 slip per stiker termal (Hitam-Putih murni)"
        }
        orderIds={orders.map((o) => o.id)}
      />

      <style>{`
        @media print {
          @page {
            size: ${isWishCard ? "50mm 30mm" : "100mm 150mm"};
            margin: ${isWishCard ? "1mm" : "3mm"};
          }
          .batch-page {
            page-break-after: always;
            break-after: page;
          }
          .batch-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      <div className="p-6 print:p-0 flex flex-col items-center gap-6 print:gap-0">
        {orders.map((order) => {
          if (isWishCard) {
            return (
              <div
                key={order.id}
                className="batch-page thermal-border bg-white text-black border-2 border-black flex flex-col justify-between overflow-hidden"
                style={{ width: "50mm", height: "30mm", padding: "2mm" }}
              >
                <div className="flex items-center justify-between border-b border-black pb-0.5 text-[7pt] font-bold leading-none">
                  <span className="truncate">TO: {order.recipient_name.toUpperCase()}</span>
                  <span className="text-[6pt] shrink-0 ml-1">#{order.order_number.slice(-6)}</span>
                </div>
                <div className="flex-1 flex items-center justify-center text-center px-1 py-0.5">
                  <p className="text-[7.5pt] font-medium leading-tight line-clamp-3">
                    &ldquo;{order.wish_card_text || "Specially packed with love for you!"}&rdquo;
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-black pt-0.5 text-[6.5pt] leading-none">
                  <span className="font-bold truncate">FROM: {order.sender_name.toUpperCase()}</span>
                  <span className="inline-flex items-center gap-1 shrink-0 ml-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/brand/logo-2.png"
                      alt={storeName}
                      className="w-4 h-4 object-contain scale-125"
                      style={{ filter: "grayscale(1) contrast(1.45)" }}
                    />
                    <span className="text-[5.5pt] font-bold">{storeName}</span>
                  </span>
                </div>
                <div className="text-center text-[4.8pt] font-bold tracking-tight leading-none pt-0.5">
                  {BRAND_TITLE}
                </div>
              </div>
            );
          }

          const { requirements } = buildOrderRequirements({
            editionItems: order.edition.items,
            quantity: order.quantity,
            useOuterBox: order.use_outer_box,
            outerBoxMaterial: outerBox,
            outerBubbleMaterial: outerBubble,
            airPillowMaterial: airPillow,
          });

          return (
            <div
              key={order.id}
              className="batch-page thermal-border bg-white text-black border-2 border-black flex flex-col justify-between"
              style={{ width: "100mm", minHeight: "144mm", padding: "3.5mm" }}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between border-b-2 border-black pb-2">
                  <div className="flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/brand/logo-2.png"
                      alt={storeName}
                      className="w-10 h-10 object-contain scale-125 shrink-0"
                      style={{ filter: "grayscale(1) contrast(1.45)" }}
                    />
                    <div>
                      <p className="text-[9pt] font-extrabold uppercase tracking-wider">
                        {storeName}
                      </p>
                      <p className="text-[6.5pt] font-semibold tracking-tight">{BRAND_SLOGAN}</p>
                      <p className="text-[11pt] font-black leading-tight mt-0.5">
                        {order.order_number}
                      </p>
                    </div>
                  </div>
                  <div className="text-right text-[7.5pt]">
                    <p className="font-bold">{order.channel}</p>
                    <p>{order.courier || "Ekspedisi Manual"}</p>
                    {order.tracking_number && <p className="font-bold">{order.tracking_number}</p>}
                  </div>
                </div>

                <div className="border-2 border-black p-1.5 text-center bg-white">
                  <p className="text-[8.5pt] font-black uppercase">
                    {order.use_outer_box
                      ? "[X] PAKAI KARDUS PELAPIS LUAR (+0.3m BUBBLE)"
                      : "[ ] TANPA KARDUS LUAR (WAJIB 1.0m BUBBLE LUAR)"}
                  </p>
                </div>

                <div className="border-b border-black pb-2 text-[8pt] space-y-0.5">
                  <p>
                    <strong>EDISI:</strong> {order.edition_name_snapshot} (Qty: {order.quantity}{" "}
                    paket)
                  </p>
                  <p>
                    <strong>PENERIMA (TO):</strong> {order.recipient_name}{" "}
                    {order.recipient_phone ? `(${order.recipient_phone})` : ""}
                  </p>
                  <p>
                    <strong>PENGIRIM (FROM):</strong> {order.sender_name}
                  </p>
                  {order.shipping_address && (
                    <p className="text-[7.5pt]">
                      <strong>ALAMAT:</strong> {order.shipping_address}
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-[8pt] font-black uppercase mb-1 border-b border-black pb-0.5">
                    QC Checklist Isi & Packing:
                  </p>
                  <div className="space-y-1 text-[7.5pt]">
                    {requirements.map((req) => (
                      <div
                        key={req.raw_material.id}
                        className="flex items-center justify-between border-b border-dotted border-black pb-0.5"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="inline-block w-3 h-3 border border-black shrink-0" />
                          <span className="font-medium">{req.raw_material.name}</span>
                        </div>
                        <span className="font-bold shrink-0 ml-2">
                          {formatQty(req.qty_needed, req.raw_material.unit)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border border-black p-2 text-[7.5pt]">
                  <p className="font-bold uppercase text-[7pt] mb-0.5">Teks Wish Card:</p>
                  <p className="italic">
                    &ldquo;{order.wish_card_text || "Tidak ada catatan ucapan"}&rdquo;
                  </p>
                  {order.special_note && (
                    <p className="mt-1 pt-1 border-t border-black text-[7pt] font-bold">
                      <strong>INSTRUKSI KHUSUS:</strong> {order.special_note}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-black space-y-1 text-[7pt] mt-2">
                <div className="flex items-center justify-between">
                  <span>QC Packer: _______________</span>
                  <span>Dicetak: {new Date().toLocaleDateString("id-ID")}</span>
                </div>
                <p className="text-center text-[6.5pt] font-bold tracking-tight pt-0.5 border-t border-dotted border-black">
                  {BRAND_TITLE}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
