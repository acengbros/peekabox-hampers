"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Gift, ArrowUpRight, Play, Sparkles } from "lucide-react";
import { formatRupiah } from "@/lib/bom";
import { BRAND_NAME, BRAND_SLOGAN } from "@/lib/brand";

export interface PublicEditionCard {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  video_url: string | null;
  selling_price: number;
  max_stock: number;
  item_names: string[];
}

interface Props {
  storeName: string;
  editions: PublicEditionCard[];
  whatsappContactUrl: string;
}

const FRAME_THEMES = [
  {
    borderClass: "border-[#FF85A2]",
    cardBgClass: "bg-[#FFF0F5]",
    tagBgClass: "bg-[#FF85A2] text-[#141414]",
  },
  {
    borderClass: "border-[#FAF3E0]",
    cardBgClass: "bg-[#FAF3E0]",
    tagBgClass: "bg-[#FCE38A] text-[#141414]",
  },
  {
    borderClass: "border-[#D99BB0]",
    cardBgClass: "bg-[#FCEBF0]",
    tagBgClass: "bg-[#141414] text-[#FFB6C1]",
  },
];

export default function PublicEditorialShowcase({
  storeName,
  editions,
  whatsappContactUrl,
}: Props) {
  const [hoveredCard, setHoveredCard] = useState(false);
  const cursorRef = useRef<HTMLDivElement>(null);
  const targetPos = useRef({ x: -200, y: -200 });
  const currentPos = useRef({ x: -200, y: -200 });

  useEffect(() => {
    let rafId = 0;
    const animate = () => {
      currentPos.current.x += (targetPos.current.x - currentPos.current.x) * 0.22;
      currentPos.current.y += (targetPos.current.y - currentPos.current.y) * 0.22;
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${currentPos.current.x + 14}px, ${currentPos.current.y - 18}px, 0)`;
      }
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, []);

  function handleMouseMove(e: React.MouseEvent) {
    targetPos.current.x = e.clientX;
    targetPos.current.y = e.clientY;
  }

  return (
    <div className="min-h-screen bg-[#FFF5F8] text-[#141414] selection:bg-[#FF85A2]/40">
      {/* Custom Floating Pill Cursor (Desktop Hover) */}
      <div
        ref={cursorRef}
        aria-hidden
        className={`hidden lg:flex fixed top-0 left-0 z-50 pointer-events-none items-center gap-2 px-4 py-2 rounded-full bg-[#FFF5F8] border-2 border-[#141414] shadow-[4px_4px_0px_#141414] text-[11px] font-black uppercase tracking-wider text-[#141414] whitespace-nowrap transition-opacity duration-150 ${
          hoveredCard ? "opacity-100" : "opacity-0"
        }`}
      >
        <span className="w-2 h-2 rounded-full bg-[#FF85A2]" />
        LIHAT DETAIL → PESAN SEKARANG
      </div>

      {/* 1. Top Navigation Bar Minimalis */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#FFF5F8]/85 border-b border-[#141414]/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          {/* Kiri: Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="w-9 h-9 rounded-full bg-[#141414] text-[#FF85A2] flex items-center justify-center font-black text-sm tracking-tighter group-hover:scale-105 transition">
              PB
            </span>
            <span className="text-xl sm:text-2xl font-black tracking-tight text-[#141414]">
              {storeName}
            </span>
          </Link>

          {/* Tengah: Pill Navigasi Putih Bersih */}
          <nav className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-center">
            <div className="inline-flex items-center gap-1 px-2 py-1.5 rounded-full bg-white border border-[#141414]/15 shadow-xs text-xs font-bold">
              <a
                href="#katalog"
                className="px-3.5 py-1.5 rounded-full text-[#141414] hover:bg-[#FFF5F8] transition"
              >
                Katalog
              </a>
              <Link
                href="/cek-pesanan"
                className="px-3.5 py-1.5 rounded-full text-[#141414] hover:bg-[#FFF5F8] transition"
              >
                Cek Pesanan
              </Link>
              <a
                href="#cara-order"
                className="px-3.5 py-1.5 rounded-full text-[#141414] hover:bg-[#FFF5F8] transition"
              >
                Cara Order
              </a>
            </div>
          </nav>

          {/* Kanan: Tombol Pill Kontras Hubungi Kami */}
          <a
            href={whatsappContactUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="order-2 sm:order-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#141414] text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#141414] border-2 border-[#141414] text-xs font-black uppercase tracking-wider transition"
          >
            <span className="w-2 h-2 rounded-full bg-[#FF85A2] animate-pulse" />
            HUBUNGI KAMI
          </a>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-24">
        {/* 2. Hero Header */}
        <section className="text-center max-w-4xl mx-auto space-y-4 mb-12 sm:mb-16">
          <p className="font-serif italic text-lg sm:text-2xl text-[#141414]/80">
            &ldquo;{BRAND_SLOGAN}&rdquo;
          </p>
          <h1 className="text-5xl sm:text-7xl lg:text-8xl font-black uppercase tracking-tighter leading-[0.92] text-[#141414]">
            KOLEKSI HAMPERS
          </h1>
          <p className="text-xs sm:text-sm font-medium text-zinc-600 max-w-xl mx-auto pt-2">
            Kurasi hadiah custom bernuansa hangat dengan wish card personal dan stok real-time dari{" "}
            <strong className="text-[#141414]">{storeName}</strong>. Scroll ke bawah untuk menelusuri
            setiap edisi.
          </p>
        </section>

        {/* Stacked Card Carousel (Scroll-Driven Sticky Stack) */}
        <section id="katalog" className="max-w-3xl mx-auto pb-8">
          {editions.length === 0 ? (
            <div className="bg-white border-2 border-[#141414] rounded-3xl p-12 text-center shadow-[6px_6px_0px_#141414]">
              <Gift className="w-10 h-10 text-[#FF85A2] mx-auto mb-3" />
              <p className="font-bold text-base">Belum ada edisi hampers yang aktif saat ini.</p>
            </div>
          ) : (
            <div className="space-y-10 sm:space-y-14">
              {editions.map((ed, idx) => {
                const theme = FRAME_THEMES[idx % FRAME_THEMES.length];
                const isReady = ed.max_stock > 0;
                const stickyTopPx = 88 + Math.min(idx, 5) * 18;
                const scaleStep = Math.max(0.95, 1 - (editions.length - 1 - idx) * 0.01);

                return (
                  <div
                    key={ed.id}
                    className="sticky"
                    style={{
                      top: `${stickyTopPx}px`,
                      zIndex: idx + 1,
                    }}
                  >
                    <Link
                      href={`/order/${ed.slug}`}
                      onMouseEnter={() => setHoveredCard(true)}
                      onMouseLeave={() => setHoveredCard(false)}
                      onMouseMove={handleMouseMove}
                      style={{ transform: `scale(${scaleStep})` }}
                      className={`group block lg:cursor-none rounded-[2rem] border-[6px] sm:border-[8px] ${theme.borderClass} ${theme.cardBgClass} ring-2 ring-[#141414] shadow-[0_22px_50px_-14px_rgba(20,20,20,0.24)] overflow-hidden transition-transform duration-300 hover:-translate-y-1`}
                    >
                      {/* Foto Produk Utama Penuh */}
                      <div className="relative w-full h-[300px] sm:h-[430px] overflow-hidden border-b-2 border-[#141414] bg-[#FAF3E0]">
                        {ed.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ed.image_url}
                            alt={ed.name}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#FFEBF0] via-[#FAF3E0] to-[#FFD6E3] flex flex-col items-center justify-center gap-3 p-6 text-center">
                            <Gift className="w-12 h-12 text-[#141414]" />
                            <span className="font-serif italic text-lg text-[#141414]/80">
                              {BRAND_NAME} Curated Edition
                            </span>
                          </div>
                        )}

                        {/* Badge Harga & Status Stok */}
                        <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                          <span className="px-4 py-1.5 rounded-full bg-[#141414] text-[#FFF5F8] text-xs sm:text-sm font-black tracking-wide shadow-md">
                            {formatRupiah(ed.selling_price)}
                          </span>

                          <div className="flex items-center gap-2">
                            {ed.video_url && (
                              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/95 border border-[#141414] text-[#141414] text-[11px] font-black uppercase">
                                <Play className="w-3 h-3 fill-[#141414]" /> Video
                              </span>
                            )}
                            <span
                              className={`px-3.5 py-1.5 rounded-full border-2 border-[#141414] text-[11px] font-black uppercase tracking-wider ${
                                isReady
                                  ? "bg-[#FF85A2] text-[#141414]"
                                  : "bg-[#FAF3E0] text-[#141414]"
                              }`}
                            >
                              {isReady ? `Ready Stock (${ed.max_stock})` : "Pre-Order"}
                            </span>
                          </div>
                        </div>

                        {/* Indikator Edisi */}
                        <div className="absolute bottom-3 left-4">
                          <span className="px-3 py-1 rounded-full bg-white/90 border border-[#141414] text-[10px] font-black uppercase tracking-widest text-[#141414]">
                            Edisi {String(idx + 1).padStart(2, "0")}
                          </span>
                        </div>
                      </div>

                      {/* Footer Kartu: Judul Edisi Besar + Deskripsi Singkat */}
                      <div className="p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="space-y-1.5">
                          <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight leading-none text-[#141414]">
                            {ed.name}
                          </h2>
                          <p className="text-xs sm:text-sm text-zinc-700 font-medium line-clamp-2">
                            {ed.description || ed.item_names.join(" • ")}
                          </p>
                        </div>

                        <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#141414] text-[#FFB6C1] text-xs font-black uppercase tracking-wider shrink-0 self-start sm:self-end">
                          Pesan <ArrowUpRight className="w-4 h-4" />
                        </span>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Cara Order Editorial Section */}
        <section
          id="cara-order"
          className="max-w-3xl mx-auto mt-14 sm:mt-20 p-6 sm:p-8 rounded-3xl bg-[#FAF3E0] border-2 border-[#141414] shadow-[6px_6px_0px_#141414]"
        >
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-[#141414] mb-4">
            <Sparkles className="w-4 h-4 text-[#D81B60]" />
            Cara Order di {storeName}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs sm:text-sm">
            <div className="p-4 rounded-2xl bg-white border border-[#141414]/20">
              <p className="font-black text-base text-[#141414]">01. Pilih Edisi</p>
              <p className="text-zinc-600 mt-1">
                Klik kartu koleksi untuk melihat video unboxing dan detail isi paket.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#141414]/20">
              <p className="font-black text-base text-[#141414]">02. Tulis Wish Card</p>
              <p className="text-zinc-600 mt-1">
                Isi nama pengirim, penerima, ucapan personal, serta opsi kardus pelapis luar.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-[#141414]/20">
              <p className="font-black text-base text-[#141414]">03. Konfirmasi WA</p>
              <p className="text-zinc-600 mt-1">
                Pesanan tercatat otomatis &amp; langsung terhubung ke WhatsApp Admin resmi kami.
              </p>
            </div>
          </div>
        </section>

        {/* 4. CTA Bawah Editorial */}
        <div className="mt-12 text-center">
          <Link
            href="/cek-pesanan"
            className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-none bg-[#141414] text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#141414] border-2 border-[#141414] shadow-[6px_6px_0px_#FF85A2] hover:shadow-[6px_6px_0px_#141414] text-xs sm:text-sm font-black uppercase tracking-widest transition"
          >
            → LIHAT SEMUA &amp; LACAK PESANAN
          </Link>
        </div>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-[#141414]/15 text-center text-xs text-zinc-600">
          &copy; {new Date().getFullYear()} <strong className="text-[#141414]">{storeName}</strong> —{" "}
          <span className="font-serif italic">{BRAND_SLOGAN}</span>
        </footer>
      </main>

      {/* Rotating Circular SVG Badge di Pojok Kanan Bawah */}
      <a
        href="#katalog"
        aria-label="PeekaBoox — Gifts that keep on giving"
        className="fixed bottom-5 right-5 z-40 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#FFF5F8]/90 backdrop-blur-xs border-2 border-[#141414] shadow-lg flex items-center justify-center hover:scale-105 transition"
      >
        <svg
          viewBox="0 0 120 120"
          className="w-full h-full p-1"
          style={{ animation: "spin 18s linear infinite" }}
        >
          <defs>
            <path
              id="peekabooxBadgePath"
              d="M 60, 60 m -43, 0 a 43,43 0 1,1 86,0 a 43,43 0 1,1 -86,0"
            />
          </defs>
          <text
            fill="#141414"
            fontSize="9.3"
            fontWeight="900"
            letterSpacing="1.6"
            className="uppercase"
          >
            <textPath href="#peekabooxBadgePath" startOffset="0%">
              PEEKABOOX • GIFTS THAT KEEP ON GIVING •
            </textPath>
          </text>
        </svg>
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="w-9 h-9 rounded-full bg-[#FF85A2] border-2 border-[#141414] text-[#141414] flex items-center justify-center">
            <Gift className="w-4 h-4" />
          </span>
        </span>
      </a>
    </div>
  );
}
