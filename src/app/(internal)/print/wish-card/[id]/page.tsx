import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { BRAND_TITLE, resolveStoreName } from "@/lib/brand";
import PrintToolbar from "@/components/PrintToolbar";

export const dynamic = "force-dynamic";

export default async function PrintWishCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");

  const { id } = await params;
  const [order, storeSetting] = await Promise.all([
    prisma.order.findUnique({ where: { id } }),
    prisma.appSetting.findUnique({ where: { key: "store_name" } }),
  ]);

  if (!order) notFound();
  const storeName = resolveStoreName(storeSetting?.value);

  return (
    <div className="min-h-screen bg-[#FFF5F8]">
      <PrintToolbar
        title={`Cetak Label Wish Card — ${order.order_number}`}
        subtitle="Ukuran Stiker Termal 50mm x 30mm (Otomatis Hitam-Putih murni saat Print)"
        orderIds={[order.id]}
      />

      <style>{`
        @media print {
          @page {
            size: 50mm 30mm;
            margin: 1mm;
          }
        }
      `}</style>

      <div className="p-6 print:p-0 flex justify-center">
        <div
          className="thermal-border bg-white text-black border-2 border-black flex flex-col justify-between overflow-hidden"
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
      </div>
    </div>
  );
}
