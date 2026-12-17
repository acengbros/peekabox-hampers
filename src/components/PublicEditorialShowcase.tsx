"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Gift,
  ArrowUpRight,
  Play,
  Sparkles,
  ChevronUp,
  ChevronDown,
  X,
  LayoutGrid,
  Building2,
} from "lucide-react";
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
  whatsappBulkUrl: string;
}

const FRAME_THEMES = [
  {
    borderClass: "border-[#FF85A2]",
    cardBgClass: "bg-[#FFF0F5]",
  },
  {
    borderClass: "border-[#FAF3E0]",
    cardBgClass: "bg-[#FAF3E0]",
  },
  {
    borderClass: "border-[#D99BB0]",
    cardBgClass: "bg-[#FCEBF0]",
  },
];

const RING_RADIUS = 53;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const PRELOADER_SESSION_KEY = "peekaboox_preloader_seen";

export default function PublicEditorialShowcase({
  storeName,
  editions,
  whatsappContactUrl,
  whatsappBulkUrl,
}: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [droppingIdx, setDroppingIdx] = useState<number | null>(null);
  const [risingState, setRisingState] = useState<{
    idx: number;
    phase: "start" | "in";
  } | null>(null);
  const [snapIdx, setSnapIdx] = useState<number | null>(null);

  const [caraOrderOpen, setCaraOrderOpen] = useState(false);
  const [allEditionsOpen, setAllEditionsOpen] = useState(false);
  const [hoveredCard, setHoveredCard] = useState(false);

  // Preloader 0 -> 100% state
  const [loadProgress, setLoadProgress] = useState(0);
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [preloaderHidden, setPreloaderHidden] = useState(false);

  const cursorRef = useRef<HTMLDivElement>(null);
  const targetPos = useRef({ x: -200, y: -200 });
  const currentPos = useRef({ x: -200, y: -200 });
  const lastStepAt = useRef(0);
  const touchStartY = useRef<number | null>(null);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const total = editions.length;

  // Cleanup animation timers on unmount
  useEffect(() => {
    return () => {
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    };
  }, []);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    const now = Date.now();
    if (now - lastStepAt.current < 480) return;
    lastStepAt.current = now;

    if (animTimerRef.current) clearTimeout(animTimerRef.current);
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);

    setRisingState(null);
    setActiveIndex((prev) => {
      const leaving = prev;
      setDroppingIdx(leaving);

      animTimerRef.current = setTimeout(() => {
        setSnapIdx(leaving);
        setDroppingIdx(null);
        snapTimerRef.current = setTimeout(() => {
          setSnapIdx(null);
        }, 40);
      }, 540);

      return (prev + 1) % total;
    });
  }, [total]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    const now = Date.now();
    if (now - lastStepAt.current < 480) return;
    lastStepAt.current = now;

    if (animTimerRef.current) clearTimeout(animTimerRef.current);
    if (snapTimerRef.current) clearTimeout(snapTimerRef.current);

    setDroppingIdx(null);
    setSnapIdx(null);

    setActiveIndex((prev) => {
      const prevIdx = (prev - 1 + total) % total;
      setRisingState({ idx: prevIdx, phase: "start" });

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setRisingState({ idx: prevIdx, phase: "in" });
        });
      });

      animTimerRef.current = setTimeout(() => {
        setRisingState(null);
      }, 650);

      return prevIdx;
    });
  }, [total]);

  // Animasi loading 0% -> 100% hanya sekali per sesi tab
  useEffect(() => {
    let rafId = 0;
    let finishTimer: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;

    const alreadySeen =
      typeof window !== "undefined" && sessionStorage.getItem(PRELOADER_SESSION_KEY) === "1";

    if (alreadySeen) {
      rafId = requestAnimationFrame(() => {
        setLoadProgress(100);
        setPreloaderDone(true);
        setPreloaderHidden(true);
      });
      return () => cancelAnimationFrame(rafId);
    }

    const durationMs = 1150;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const pct = Math.round(eased * 100);
      setLoadProgress(pct);

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        if (typeof window !== "undefined") {
          sessionStorage.setItem(PRELOADER_SESSION_KEY, "1");
        }
        finishTimer = setTimeout(() => {
          setPreloaderDone(true);
          hideTimer = setTimeout(() => setPreloaderHidden(true), 650);
        }, 160);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (finishTimer) clearTimeout(finishTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);

  // Custom smooth floating pill cursor (Desktop)
  useEffect(() => {
    let rafId = 0;
    const animate = () => {
      currentPos.current.x += (targetPos.current.x - currentPos.current.x) * 0.2;
      currentPos.current.y += (targetPos.current.y - currentPos.current.y) * 0.2;
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${currentPos.current.x + 14}px, ${currentPos.current.y - 18}px, 0)`;
      }
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const anyModalOpen = caraOrderOpen || allEditionsOpen;

  // Keyboard navigation (ArrowDown / ArrowUp)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!preloaderDone) return;
      if (anyModalOpen) {
        if (e.key === "Escape") {
          setCaraOrderOpen(false);
          setAllEditionsOpen(false);
        }
        return;
      }
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [anyModalOpen, goNext, goPrev, preloaderDone]);

  function handleWheel(e: React.WheelEvent) {
    if (!preloaderDone || anyModalOpen || total <= 1) return;
    if (Math.abs(e.deltaY) < 12) return;

    if (e.deltaY > 0) {
      goNext();
    } else {
      goPrev();
    }
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartY.current = e.touches[0]?.clientY ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (!preloaderDone || anyModalOpen || touchStartY.current === null || total <= 1) {
      return;
    }
    const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
    const diff = touchStartY.current - endY;
    touchStartY.current = null;
    // Hanya swipe jari ke atas (diff > 30) yang memutar kartu berikutnya;
    // tarik jari ke bawah dibiarkan alami untuk pull-to-refresh browser HP.
    if (diff > 30) {
      goNext();
    }
  }

  function handleMouseMove(e: React.MouseEvent) {
    targetPos.current.x = e.clientX;
    targetPos.current.y = e.clientY;
  }

  const sweepDeg = (loadProgress / 100) * 360;
  const strokeOffset = RING_CIRCUMFERENCE - (loadProgress / 100) * RING_CIRCUMFERENCE;

  return (
    <div
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="h-dvh w-full overflow-hidden flex flex-col justify-between bg-[#FFF5F8] text-[#141414] selection:bg-[#FF85A2]/40 relative"
    >
      {/* PRELOADER LAYER: Buletan PeekaBoox mengisi penuh 0% -> 100% */}
      {!preloaderHidden && (
        <div
          aria-hidden={preloaderDone}
          className={`fixed inset-0 z-50 bg-[#FFF5F8] flex flex-col items-center justify-center gap-5 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            preloaderDone ? "opacity-0 scale-105 pointer-events-none" : "opacity-100 scale-100"
          }`}
        >
          <div className="relative w-60 h-60 sm:w-72 sm:h-72 flex items-center justify-center">
            <svg viewBox="0 0 120 120" className="absolute inset-0 w-full h-full -rotate-90">
              <circle
                cx="60"
                cy="60"
                r={RING_RADIUS}
                fill="none"
                stroke="#FAD1DE"
                strokeWidth="2.5"
              />
              <circle
                cx="60"
                cy="60"
                r={RING_RADIUS}
                fill="none"
                stroke="#141414"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeOffset}
              />
            </svg>

            <svg
              viewBox="0 0 120 120"
              className="absolute inset-0 w-full h-full p-2"
              style={{ animation: "spin 18s linear infinite" }}
            >
              <defs>
                <path
                  id="loaderRingPathBase"
                  d="M 60, 60 m -41, 0 a 41,41 0 1,1 82,0 a 41,41 0 1,1 -82,0"
                />
              </defs>
              <text
                fill="#141414"
                fillOpacity="0.18"
                fontSize="8.4"
                fontWeight="900"
                letterSpacing="1.2"
                textLength="250"
                lengthAdjust="spacing"
                className="uppercase"
              >
                <textPath href="#loaderRingPathBase" startOffset="0%">
                  PEEKABOOX • GIFTS THAT KEEP ON GIVING •
                </textPath>
              </text>
            </svg>

            <div
              className="absolute inset-0 w-full h-full"
              style={{
                maskImage: `conic-gradient(#000 0deg ${sweepDeg}deg, transparent ${sweepDeg}deg 360deg)`,
                WebkitMaskImage: `conic-gradient(#000 0deg ${sweepDeg}deg, transparent ${sweepDeg}deg 360deg)`,
              }}
            >
              <svg
                viewBox="0 0 120 120"
                className="w-full h-full p-2"
                style={{ animation: "spin 18s linear infinite" }}
              >
                <defs>
                  <path
                    id="loaderRingPathFill"
                    d="M 60, 60 m -41, 0 a 41,41 0 1,1 82,0 a 41,41 0 1,1 -82,0"
                  />
                </defs>
                <text
                  fill="#141414"
                  fontSize="8.4"
                  fontWeight="900"
                  letterSpacing="1.2"
                  textLength="250"
                  lengthAdjust="spacing"
                  className="uppercase"
                >
                  <textPath href="#loaderRingPathFill" startOffset="0%">
                    PEEKABOOX • GIFTS THAT KEEP ON GIVING •
                  </textPath>
                </text>
              </svg>
            </div>

            {/* Logo PeekaBoox & Persentase 0%–100% di Tengah Lingkaran */}
            <div className="relative z-10 flex flex-col items-center justify-center text-center px-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-text-only.png"
                alt={storeName}
                className="w-28 sm:w-36 h-auto object-contain select-none"
              />
              <span className="mt-1.5 px-2.5 py-0.5 rounded-full bg-[#FF85A2] border border-[#141414] text-xs font-black tabular-nums text-[#141414]">
                {loadProgress}%
              </span>
            </div>
          </div>

          <p className="font-serif italic text-xs sm:text-sm text-[#141414]/75 tracking-wide">
            Hi it&apos;s {storeName}...
          </p>
        </div>
      )}

      {/* Custom Floating Pill Cursor (Desktop Hover) */}
      <div
        ref={cursorRef}
        aria-hidden
        className={`hidden lg:flex fixed top-0 left-0 z-40 pointer-events-none items-center gap-2 px-4 py-2 rounded-full bg-[#FFF5F8] border-2 border-[#141414] shadow-[4px_4px_0px_#141414] text-[11px] font-black uppercase tracking-wider text-[#141414] whitespace-nowrap transition-opacity duration-200 ${
          hoveredCard && !anyModalOpen && preloaderDone ? "opacity-100" : "opacity-0"
        }`}
      >
        <span className="w-2 h-2 rounded-full bg-[#FF85A2]" />
        LIHAT DETAIL → PESAN SEKARANG
      </div>

      {/* Wrapper Konten Utama */}
      <div
        className={`h-full w-full flex flex-col justify-between transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          preloaderDone ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
        }`}
      >
        {/* 1. Top Navigation Bar Minimalis */}
        <header className="shrink-0 z-30 border-b border-[#141414]/10 bg-[#FFF5F8]/90 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2">
            <Link href="/" className="flex items-center group shrink-0" aria-label={storeName}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-text-only.png"
                alt={storeName}
                className="h-12 sm:h-14 md:h-16 w-auto object-contain group-hover:scale-105 transition-transform"
              />
            </Link>

            <nav className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-center">
              <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-full bg-white border border-[#141414]/15 shadow-xs text-[11px] sm:text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setCaraOrderOpen(false);
                    setActiveIndex(0);
                  }}
                  className="px-3 py-1 rounded-full text-[#141414] hover:bg-[#FFF5F8] transition"
                >
                  Katalog
                </button>
                <Link
                  href="/cek-pesanan"
                  className="px-3 py-1 rounded-full text-[#141414] hover:bg-[#FFF5F8] transition"
                >
                  Cek Pesanan
                </Link>
                <button
                  type="button"
                  onClick={() => setCaraOrderOpen(true)}
                  className="px-3 py-1 rounded-full text-[#141414] hover:bg-[#FFF5F8] transition"
                >
                  Cara Order
                </button>
              </div>
            </nav>

            <a
              href={whatsappContactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="order-2 sm:order-3 inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-[#141414] text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#141414] border-2 border-[#141414] text-[11px] sm:text-xs font-black uppercase tracking-wider transition"
            >
              <span className="w-2 h-2 rounded-full bg-[#FF85A2] animate-pulse" />
              HUBUNGI KAMI
            </a>
          </div>
        </header>

        {/* 2. Hero Header Tetap Stay */}
        <section className="shrink-0 text-center px-4 pt-3 sm:pt-5 pb-1">
          <p className="font-serif italic text-sm sm:text-lg text-[#141414]/80">
            &ldquo;{BRAND_SLOGAN}&rdquo;
          </p>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tighter leading-[0.95] text-[#141414] mt-0.5">
            KOLEKSI HAMPERS
          </h1>
        </section>

        {/* 3. Infinite Looping Stacked Card Deck */}
        <main className="flex-1 min-h-0 w-full max-w-4xl mx-auto px-4 sm:px-6 flex flex-col items-center justify-center relative">
          {editions.length === 0 ? (
            <div className="w-full max-w-2xl bg-white border-2 border-[#141414] rounded-3xl p-10 text-center shadow-[6px_6px_0px_#141414]">
              <Gift className="w-10 h-10 text-[#FF85A2] mx-auto mb-3" />
              <p className="font-bold text-base">Belum ada edisi hampers yang aktif saat ini.</p>
            </div>
          ) : (
            <div className="relative w-full max-w-2xl h-[min(54dvh,470px)] sm:h-[min(58dvh,500px)]">
              {editions.map((ed, idx) => {
                const theme = FRAME_THEMES[idx % FRAME_THEMES.length];
                const isReady = ed.max_stock > 0;
                const circularOffset = (idx - activeIndex + total) % total;
                const isCurrent = circularOffset === 0;
                const isDropping = droppingIdx === idx;
                const isRisingStart = risingState?.idx === idx && risingState.phase === "start";
                const isRisingIn = risingState?.idx === idx && risingState.phase === "in";
                const isSnapping = snapIdx === idx;

                const depth = Math.min(circularOffset, 3);

                let transformStyle = `translate3d(0, ${depth * 14}px, 0) scale(${1 - depth * 0.042})`;
                let opacityValue = circularOffset > 3 ? 0 : 1 - depth * 0.07;
                let zIndexValue = total - circularOffset;
                let transitionStyle =
                  "transform 680ms cubic-bezier(0.16, 1, 0.3, 1), opacity 480ms cubic-bezier(0.16, 1, 0.3, 1)";

                if (isDropping) {
                  transformStyle = "translate3d(0, 128%, 0) rotate(-2.5deg) scale(0.95)";
                  opacityValue = 0;
                  zIndexValue = total + 20;
                } else if (isRisingStart) {
                  transformStyle = "translate3d(0, 128%, 0) rotate(-2.5deg) scale(0.95)";
                  opacityValue = 0;
                  zIndexValue = total + 25;
                  transitionStyle = "none";
                } else if (isRisingIn) {
                  transformStyle = "translate3d(0, 0, 0) scale(1)";
                  opacityValue = 1;
                  zIndexValue = total + 25;
                } else if (isSnapping) {
                  transitionStyle = "none";
                  opacityValue = 0;
                }

                return (
                  <div
                    key={ed.id}
                    style={{
                      transform: transformStyle,
                      opacity: opacityValue,
                      zIndex: zIndexValue,
                      pointerEvents: isCurrent && !isDropping ? "auto" : "none",
                      transition: transitionStyle,
                    }}
                    className="absolute inset-0 will-change-transform"
                  >
                    <Link
                      href={`/order/${ed.slug}`}
                      onMouseEnter={() => isCurrent && setHoveredCard(true)}
                      onMouseLeave={() => setHoveredCard(false)}
                      onMouseMove={handleMouseMove}
                      className={`group h-full flex flex-col lg:cursor-none rounded-[1.75rem] sm:rounded-[2rem] border-[6px] sm:border-[8px] ${theme.borderClass} ${theme.cardBgClass} ring-2 ring-[#141414] shadow-[0_22px_50px_-14px_rgba(20,20,20,0.28)] overflow-hidden transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1`}
                    >
                      <div className="relative flex-1 min-h-0 w-full overflow-hidden border-b-2 border-[#141414] bg-[#FAF3E0]">
                        {ed.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ed.image_url}
                            alt={ed.name}
                            loading="eager"
                            className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#FFEBF0] via-[#FAF3E0] to-[#FFD6E3] flex flex-col items-center justify-center gap-2 p-6 text-center">
                            <Gift className="w-10 h-10 text-[#141414]" />
                            <span className="font-serif italic text-base text-[#141414]/80">
                              {BRAND_NAME} Curated Edition
                            </span>
                          </div>
                        )}

                        <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 flex flex-wrap items-center justify-between gap-2">
                          <span className="px-3.5 py-1 sm:px-4 sm:py-1.5 rounded-full bg-[#141414] text-[#FFF5F8] text-xs sm:text-sm font-black tracking-wide shadow-md">
                            {formatRupiah(ed.selling_price)}
                          </span>

                          <div className="flex items-center gap-1.5">
                            {ed.video_url && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 border border-[#141414] text-[#141414] text-[10px] sm:text-[11px] font-black uppercase">
                                <Play className="w-3 h-3 fill-[#141414]" /> Video
                              </span>
                            )}
                            <span
                              className={`px-3 py-1 rounded-full border-2 border-[#141414] text-[10px] sm:text-[11px] font-black uppercase tracking-wider ${
                                isReady
                                  ? "bg-[#FF85A2] text-[#141414]"
                                  : "bg-[#FAF3E0] text-[#141414]"
                              }`}
                            >
                              {isReady ? `Ready Stock (${ed.max_stock})` : "Pre-Order"}
                            </span>
                          </div>
                        </div>

                        <div className="absolute bottom-2.5 left-3 sm:left-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-white/90 border border-[#141414] text-[10px] font-black uppercase tracking-widest text-[#141414]">
                            Edisi {String(idx + 1).padStart(2, "0")} /{" "}
                            {String(total).padStart(2, "0")}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 p-4 sm:p-5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="text-lg sm:text-2xl font-black uppercase tracking-tight leading-tight text-[#141414] truncate">
                            {ed.name}
                          </h2>
                          <p className="text-[11px] sm:text-xs text-zinc-700 font-medium truncate mt-0.5">
                            {ed.description || ed.item_names.join(" • ")}
                          </p>
                        </div>

                        <span className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#141414] text-[#FFB6C1] text-[11px] sm:text-xs font-black uppercase tracking-wider shrink-0">
                          Pesan <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {/* 4. Kontrol Deck Looping + Lihat Semua Edisi + Bulk Order */}
        <footer className="shrink-0 px-4 sm:px-6 pb-4 sm:pb-5 pt-2 flex flex-col items-center gap-2 z-20">
          {total > 1 && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Produk sebelumnya"
                className="w-8 h-8 rounded-full bg-white border border-[#141414] flex items-center justify-center text-[#141414] hover:bg-[#FFEBF0] transition"
              >
                <ChevronUp className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#141414]/20">
                {editions.map((ed, idx) => (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Pilih ${ed.name}`}
                    className={`h-2 rounded-full transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      idx === activeIndex
                        ? "w-6 bg-[#141414]"
                        : "w-2 bg-[#FF85A2]/60 hover:bg-[#FF85A2]"
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={goNext}
                aria-label="Produk berikutnya"
                className="w-8 h-8 rounded-full bg-white border border-[#141414] flex items-center justify-center text-[#141414] hover:bg-[#FFEBF0] transition"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            {editions.length > 0 && (
              <button
                type="button"
                onClick={() => setAllEditionsOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#FFEBF0] border border-[#141414]/25 text-[11px] font-extrabold text-[#141414] transition shadow-xs"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#D81B60]" />
                Lihat Semua Edisi ({editions.length})
              </button>
            )}

            <a
              href={whatsappBulkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAF3E0] hover:bg-[#FCE38A] border border-[#141414]/25 text-[11px] font-extrabold text-[#141414] transition shadow-xs"
            >
              <Building2 className="w-3.5 h-3.5 text-[#141414]" />
              Order Kantor / Event (&gt;10 Box)
            </a>
          </div>
        </footer>
      </div>

      {/* Rotating Circular SVG Badge di Pojok Kanan Bawah */}
      <Link
        href="/cek-pesanan"
        aria-label="PeekaBoox — Gifts that keep on giving"
        className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-[#FFF5F8]/92 backdrop-blur-xs border-2 border-[#141414] shadow-lg flex items-center justify-center hover:scale-105 transition-all duration-700 ${
          preloaderDone ? "opacity-100 scale-100" : "opacity-0 scale-90"
        }`}
      >
        <svg
          viewBox="0 0 120 120"
          className="w-full h-full p-1"
          style={{ animation: "spin 18s linear infinite" }}
        >
          <defs>
            <path
              id="peekabooxBadgePath"
              d="M 60, 60 m -41, 0 a 41,41 0 1,1 82,0 a 41,41 0 1,1 -82,0"
            />
          </defs>
          <text
            fill="#141414"
            fontSize="8.4"
            fontWeight="900"
            letterSpacing="1.2"
            textLength="250"
            lengthAdjust="spacing"
            className="uppercase"
          >
            <textPath href="#peekabooxBadgePath" startOffset="0%">
              PEEKABOOX • GIFTS THAT KEEP ON GIVING •
            </textPath>
          </text>
        </svg>
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="w-8 h-8 rounded-full bg-[#FF85A2] border-2 border-[#141414] text-[#141414] flex items-center justify-center">
            <Gift className="w-3.5 h-3.5" />
          </span>
        </span>
      </Link>

      {/* Modal Cara Order */}
      {caraOrderOpen && (
        <div
          onClick={() => setCaraOrderOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-3xl bg-[#FAF3E0] border-2 border-[#141414] shadow-[8px_8px_0px_#FF85A2] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-[#141414]">
                <Sparkles className="w-4 h-4 text-[#D81B60]" />
                Cara Order di {storeName}
              </div>
              <button
                type="button"
                onClick={() => setCaraOrderOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-[#141414] flex items-center justify-center hover:bg-[#FFEBF0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="p-3.5 rounded-2xl bg-white border border-[#141414]/20">
                <p className="font-black text-[#141414]">01. Pilih Edisi di Deck</p>
                <p className="text-zinc-600 mt-0.5">
                  Scroll atau swipe untuk menelusuri seluruh koleksi, lalu klik kartu untuk detail
                  &amp; video unboxing.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-white border border-[#141414]/20">
                <p className="font-black text-[#141414]">02. Isi Detail &amp; Wish Card</p>
                <p className="text-zinc-600 mt-0.5">
                  Lengkapi nama pengirim, penerima, ucapan personal, serta add-on kardus pelapis luar
                  jika perlu.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-white border border-[#141414]/20">
                <p className="font-black text-[#141414]">03. Konfirmasi Otomatis via WA</p>
                <p className="text-zinc-600 mt-0.5">
                  Pesanan langsung tersimpan &amp; siap dikonfirmasi ke WhatsApp Admin resmi{" "}
                  {storeName}.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[#141414]/15 flex items-center justify-between gap-3">
              <span className="text-[11px] font-bold text-zinc-600">
                Butuh hampers untuk acara atau perusahaan?
              </span>
              <a
                href={whatsappBulkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141414] text-[#FFB6C1] text-xs font-extrabold hover:bg-black shrink-0"
              >
                <Building2 className="w-3.5 h-3.5" />
                Order Kantor / Event (&gt;10 Box)
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Modal Quick Grid: Lihat Semua Edisi */}
      {allEditionsOpen && (
        <div
          onClick={() => setAllEditionsOpen(false)}
          onWheel={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#FFF5F8] border-2 border-[#141414] shadow-[8px_8px_0px_#FF85A2] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 sticky top-0 bg-[#FFF5F8] pb-3 border-b border-[#FAD1DE] z-10">
              <div>
                <h3 className="font-black text-base sm:text-lg text-[#141414] uppercase tracking-tight">
                  Semua Edisi {storeName} ({editions.length})
                </h3>
                <p className="text-xs text-zinc-500">
                  Pilih cepat edisi favoritmu untuk melihat detail &amp; video unboxing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAllEditionsOpen(false)}
                className="w-8 h-8 rounded-full bg-white border border-[#141414] flex items-center justify-center hover:bg-[#FFEBF0] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {editions.map((ed) => {
                const isReady = ed.max_stock > 0;
                return (
                  <Link
                    key={ed.id}
                    href={`/order/${ed.slug}`}
                    className="group bg-white rounded-2xl border-2 border-[#141414]/15 hover:border-[#141414] overflow-hidden flex flex-col justify-between transition shadow-xs"
                  >
                    <div className="relative h-44 bg-[#FAF3E0] border-b border-[#FAD1DE] overflow-hidden">
                      {ed.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ed.image_url}
                          alt={ed.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#FF85A2]">
                          <Gift className="w-9 h-9" />
                        </div>
                      )}
                      <span
                        className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full border border-[#141414] text-[10px] font-black uppercase ${
                          isReady ? "bg-[#FF85A2] text-[#141414]" : "bg-[#FAF3E0] text-[#141414]"
                        }`}
                      >
                        {isReady ? `Ready (${ed.max_stock})` : "Pre-Order"}
                      </span>
                    </div>

                    <div className="p-4 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-black text-sm text-[#141414] truncate">{ed.name}</p>
                        <p className="text-xs font-extrabold text-[#D81B60]">
                          {formatRupiah(ed.selling_price)}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#141414] text-[#FFB6C1] text-[11px] font-bold shrink-0">
                        Pilih <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
