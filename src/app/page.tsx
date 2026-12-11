import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { computeEditionMetrics, formatRupiah } from "@/lib/bom";
import { BRAND_SLOGAN, resolveStoreName } from "@/lib/brand";
import { Gift, Sparkles, ArrowRight, ShieldCheck, Heart, Search } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function PublicCatalogPage() {
  const [editions, storeSetting] = await Promise.all([
    prisma.edition.findMany({
      where: { is_active: true, is_archived: false },
      include: { items: { include: { raw_material: true } } },
      orderBy: { created_at: "asc" },
    }),
    prisma.appSetting.findUnique({ where: { key: "store_name" } }),
  ]);

  const storeName = resolveStoreName(storeSetting?.value);

  return (
    <div className="min-h-screen bg-[#FFF5F8] text-[#18181B]">
      <div className="max-w-5xl mx-auto px-4 py-8 sm:py-12 space-y-8">
        {/* Hero Storefront */}
        <header className="bg-[#111111] text-white rounded-3xl p-6 sm:p-10 border border-zinc-800 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FF85A2]/20 text-[#FFB6C1] border border-[#FF85A2]/40">
              <Sparkles className="w-3.5 h-3.5" /> {BRAND_SLOGAN}
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">{storeName}</h1>
            <p className="text-sm text-zinc-300 max-w-xl leading-relaxed">
              {BRAND_SLOGAN} — kado spesial bernuansa estetik dengan kartu ucapan personal. Pilih edisi favoritmu di bawah ini dan pesan langsung melalui formulir resmi {storeName}.
            </p>
            <div className="pt-1">
              <Link
                href="/cek-pesanan"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#FF85A2] text-[#111111] text-xs sm:text-sm font-extrabold hover:bg-[#F48FB1] transition"
              >
                <Search className="w-4 h-4" />
                Cek Status Pesanan &amp; Resi
              </Link>
            </div>
          </div>
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-[#FF85A2] to-[#F48FB1] text-[#111111] flex items-center justify-center shrink-0 shadow-lg shadow-[#FF85A2]/25">
            <Gift className="w-8 h-8" />
          </div>
        </header>

        {/* Value Props */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs sm:text-sm">
          <div className="bg-white rounded-2xl p-4 border border-[#FAD1DE] flex items-center gap-3">
            <Heart className="w-5 h-5 text-[#FF85A2] shrink-0" />
            <div>
              <p className="font-bold">Gratis Wish Card Custom</p>
              <p className="text-xs text-zinc-500">Tulis ucapan spesial From &amp; To</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-[#FAD1DE] flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-[#FF85A2] shrink-0" />
            <div>
              <p className="font-bold">Opsi Kardus Pelapis Luar</p>
              <p className="text-xs text-zinc-500">Pengiriman aman ke seluruh Indonesia</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-[#FAD1DE] flex items-center gap-3">
            <Gift className="w-5 h-5 text-[#FF85A2] shrink-0" />
            <div>
              <p className="font-bold">Stok Real-Time Akurat</p>
              <p className="text-xs text-zinc-500">Langsung diproses via WhatsApp Admin</p>
            </div>
          </div>
        </div>

        {/* Editions Catalog */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold tracking-tight">
              Pilihan Edisi Hampers Tersedia
            </h2>
            <Link
              href="/cek-pesanan"
              className="text-xs font-bold underline text-[#18181B] hover:text-[#FF85A2]"
            >
              Lacak Pesanan →
            </Link>
          </div>

          {editions.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#FAD1DE] p-10 text-center text-sm text-zinc-500">
              Belum ada edisi hampers yang aktif saat ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {editions.map((ed) => {
                const metrics = computeEditionMetrics(ed);
                return (
                  <div
                    key={ed.id}
                    className="bg-white rounded-3xl border border-[#FAD1DE] overflow-hidden flex flex-col justify-between shadow-xs hover:border-[#FF85A2] transition"
                  >
                    <div>
                      {ed.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ed.image_url}
                          alt={ed.name}
                          className="w-full h-52 object-cover border-b border-[#FAD1DE]"
                        />
                      ) : (
                        <div className="w-full h-40 bg-gradient-to-br from-[#FFEBF0] to-[#FFF5F8] border-b border-[#FAD1DE] flex flex-col items-center justify-center text-[#FF85A2] gap-1.5">
                          <Gift className="w-8 h-8" />
                          <span className="text-xs font-bold text-zinc-500">{ed.name}</span>
                        </div>
                      )}

                      <div className="p-6 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-lg font-extrabold text-[#18181B]">{ed.name}</h3>
                          <span className="px-3 py-1 rounded-full bg-[#18181B] text-[#FFB6C1] text-xs font-extrabold shrink-0">
                            {formatRupiah(ed.selling_price)}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                          {ed.description || "Paket hampers custom siap kirim dengan kartu ucapan."}
                        </p>
                        <div className="p-3 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs text-zinc-700">
                          <strong className="text-[#18181B]">Isi Paket:</strong>{" "}
                          {ed.items.map((i) => i.raw_material.name).join(" • ")}
                        </div>
                      </div>
                    </div>

                    <div className="px-6 pb-6 pt-3 border-t border-[#FAD1DE]/70 flex items-center justify-between gap-3">
                      <span className="text-xs font-bold text-zinc-500">
                        Stok siap kirim:{" "}
                        <strong className="text-[#18181B]">{metrics.maxStock}</strong> paket
                      </span>
                      <Link
                        href={`/order/${ed.slug}`}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#18181B] text-[#FFB6C1] text-xs sm:text-sm font-extrabold hover:bg-black transition"
                      >
                        Pesan Sekarang
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <footer className="pt-6 border-t border-[#FAD1DE] text-center text-xs text-zinc-500">
          &copy; {new Date().getFullYear()} <strong className="text-[#18181B]">{storeName}</strong> —{" "}
          {BRAND_SLOGAN}. Pemesanan resmi melalui formulir web &amp; WhatsApp.
        </footer>
      </div>
    </div>
  );
}
