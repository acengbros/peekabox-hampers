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
    frameGradientClass: "from-[#FF85A2]/75 via-[#FAD1DE]/90 to-[#FFF5F8]",
    cardBgClass: "bg-gradient-to-b from-[#FFF5F8] to-[#FFEBF0]",
    topLeftText: "CURATED GIFT ✨",
    topLeftBg: "bg-[#FF85A2] text-[#141414]",
    topLeftTilt: "-rotate-6",
    topRightTilt: "rotate-3",
    sideText: "ANTI BIASA!",
    sideTilt: "-rotate-6",
    catTilt: "rotate-6",
  },
  {
    frameGradientClass: "from-[#F3D5B5]/80 via-[#FAF3E0] to-[#FFF8EE]",
    cardBgClass: "bg-gradient-to-b from-[#FAF3E0] to-[#FFF7EC]",
    topLeftText: "CURATED GIFT ✨",
    topLeftBg: "bg-[#FFB6C1] text-[#141414]",
    topLeftTilt: "-rotate-3",
    topRightTilt: "rotate-6",
    sideText: "GIFTS THAT KEEP ON GIVING",
    sideTilt: "-rotate-3",
    catTilt: "rotate-3",
  },
  {
    frameGradientClass: "from-[#D99BB0]/75 via-[#FAD1DE]/80 to-[#FCEBF0]",
    cardBgClass: "bg-gradient-to-b from-[#FCEBF0] to-[#FFF5F8]",
    topLeftText: "CURATED GIFT ✨",
    topLeftBg: "bg-[#FF85A2] text-[#141414]",
    topLeftTilt: "-rotate-[8deg]",
    topRightTilt: "rotate-2",
    sideText: "ANTI BIASA!",
    sideTilt: "-rotate-[8deg]",
    catTilt: "rotate-[8deg]",
  },
];

function PeekingCatSticker() {
  return (
    <svg
      viewBox="0 0 120 76"
      fill="none"
      aria-hidden="true"
      className="w-full h-auto drop-shadow-[0_6px_12px_rgba(20,20,20,0.22)]"
    >
      {/* White die-cut outer sticker silhouette */}
      <g stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" fill="#FFFFFF">
        <path d="M24 58 C20 44, 22 28, 25 14 C26 9, 31 8, 35 12 L47 26 C55 24, 65 24, 73 26 L85 12 C89 8, 94 9, 95 14 C98 28, 100 44, 96 58 Z" />
        <ellipse cx="32" cy="61" rx="13" ry="8" />
        <ellipse cx="88" cy="61" rx="13" ry="8" />
      </g>

      {/* Black cat ears & head */}
      <path
        d="M24 58 C20 44, 22 28, 25 14 C26 9, 31 8, 35 12 L47 26 C55 24, 65 24, 73 26 L85 12 C89 8, 94 9, 95 14 C98 28, 100 44, 96 58 Z"
        fill="#18181B"
      />

      {/* Soft pink inner ears */}
      <path d="M29 31 C28 24, 29 18, 31 15 L41 25 Z" fill="#FF85A2" />
      <path d="M91 31 C92 24, 91 18, 89 15 L79 25 Z" fill="#FF85A2" />

      {/* Expressive round eyes */}
      <circle cx="44" cy="42" r="6.8" fill="#FFF5F8" />
      <circle cx="76" cy="42" r="6.8" fill="#FFF5F8" />
      <circle cx="45" cy="42" r="3.6" fill="#18181B" />
      <circle cx="75" cy="42" r="3.6" fill="#18181B" />
      <circle cx="46.5" cy="40" r="1.4" fill="#FFFFFF" />
      <circle cx="76.5" cy="40" r="1.4" fill="#FFFFFF" />

      {/* Cute pink nose & whiskers */}
      <path d="M56.5 48.5 C56.5 46.8, 63.5 46.8, 63.5 48.5 C63.5 50.6, 60 52.8, 60 52.8 C60 52.8, 56.5 50.6, 56.5 48.5 Z" fill="#FF85A2" />
      <path d="M27 46 L36 47 M26 51 L35 50.5 M93 46 L84 47 M94 51 L85 50.5" stroke="#FF85A2" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />

      {/* Two front paws gripping the card edge */}
      <ellipse cx="32" cy="61" rx="12" ry="7.2" fill="#18181B" stroke="#FFFFFF" strokeWidth="2.5" />
      <ellipse cx="88" cy="61" rx="12" ry="7.2" fill="#18181B" stroke="#FFFFFF" strokeWidth="2.5" />
      <circle cx="29" cy="61" r="1.8" fill="#FF85A2" />
      <circle cx="34" cy="61" r="1.8" fill="#FF85A2" />
      <circle cx="86" cy="61" r="1.8" fill="#FF85A2" />
      <circle cx="91" cy="61" r="1.8" fill="#FF85A2" />
    </svg>
  );
}

function GiftHeartDieCutSticker() {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="w-full h-auto drop-shadow-[0_6px_12px_rgba(20,20,20,0.2)]"
    >
      {/* White die-cut border */}
      <g stroke="#FFFFFF" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" fill="#FFFFFF">
        <rect x="13" y="25" width="38" height="27" rx="6" />
        <rect x="10" y="19" width="44" height="10" rx="4" />
        <path d="M32 19 C26 9, 17 11, 20 18 C22 21, 28 20, 32 19 Z" />
        <path d="M32 19 C38 9, 47 11, 44 18 C42 21, 36 20, 32 19 Z" />
      </g>

      {/* Gift box */}
      <rect x="13" y="25" width="38" height="27" rx="6" fill="#FF85A2" />
      <rect x="10" y="19" width="44" height="10" rx="4" fill="#FFB6C1" />
      <rect x="29" y="19" width="6" height="33" fill="#18181B" />
      <path d="M32 19 C26 9, 17 11, 20 18 C22 21, 28 20, 32 19 Z" fill="#18181B" />
      <path d="M32 19 C38 9, 47 11, 44 18 C42 21, 36 20, 32 19 Z" fill="#18181B" />

      {/* Little heart badge */}
      <path
        d="M32 45 C32 45, 25 40.5, 25 36.2 C25 34.1, 26.8 32.6, 28.8 32.6 C30.2 32.6, 31.3 33.4, 32 34.5 C32.7 33.4, 33.8 32.6, 35.2 32.6 C37.2 32.6, 39 34.1, 39 36.2 C39 40.5, 32 45, 32 45 Z"
        fill="#FFF5F8"
      />
    </svg>
  );
}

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
      className="h-dvh w-full overflow-x-clip overflow-y-hidden flex flex-col justify-between bg-[#FFF5F8] text-[#141414] selection:bg-[#FF85A2]/40 relative"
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
        className={`hidden lg:flex fixed top-0 left-0 z-40 pointer-events-none items-center gap-2 px-4 py-2 rounded-full glass-surface shadow-soft-pink text-[11px] font-black uppercase tracking-wider text-[#141414] whitespace-nowrap transition-opacity duration-200 ease-silky ${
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
        {/* 1. Top Navigation Bar Minimalis (Floating Glass Pill) */}
        <header className="shrink-0 z-30 border-b border-[#FAD1DE]/50 bg-[#FFF5F8]/75 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2">
            <Link href="/" className="flex items-center group shrink-0" aria-label={storeName}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-text-only.png"
                alt={storeName}
                className="h-14 sm:h-16 md:h-[72px] w-auto object-contain group-hover:scale-105 transition-transform duration-300 ease-silky"
              />
            </Link>

            <nav className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-center">
              <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-full glass-surface shadow-soft-pink text-[11px] sm:text-xs font-bold">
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
              className="order-2 sm:order-3 inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-4.5 py-2 rounded-full bg-[#141414] text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#141414] shadow-soft-pink hover:scale-[1.03] active:scale-[0.98] text-[11px] sm:text-xs font-black uppercase tracking-wider transition-all duration-300 ease-silky"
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
        <main className="flex-1 min-h-0 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 flex flex-col items-center justify-center relative overflow-visible">
          {editions.length === 0 ? (
            <div className="w-full max-w-2xl glass-surface rounded-3xl p-10 text-center shadow-soft-elevated">
              <Gift className="w-10 h-10 text-[#FF85A2] mx-auto mb-3" />
              <p className="font-bold text-base">Belum ada edisi hampers yang aktif saat ini.</p>
            </div>
          ) : (
            <div className="relative w-full max-w-2xl h-[min(50dvh,450px)] sm:h-[min(53dvh,480px)] overflow-visible">
              {editions.map((ed, idx) => {
                const theme = FRAME_THEMES[idx % FRAME_THEMES.length];
                const isReady = ed.max_stock > 0;
                const circularOffset = (idx - activeIndex + total) % total;
                const isCurrent = circularOffset === 0;
                const isDropping = droppingIdx === idx;
                const isRisingStart = risingState?.idx === idx && risingState.phase === "start";
                const isRisingIn = risingState?.idx === idx && risingState.phase === "in";
                const isSnapping = snapIdx === idx;
                const showStickers = isCurrent || isDropping || isRisingStart || isRisingIn;

                const depth = Math.min(circularOffset, 3);
                const tiltDeg = depth === 0 ? 0 : (depth % 2 === 1 ? 0.65 : -0.55) * depth;

                let transformStyle = `translate3d(0, ${depth * 14}px, 0) scale(${1 - depth * 0.04}) rotate(${tiltDeg}deg)`;
                let opacityValue = circularOffset > 3 ? 0 : 1 - depth * 0.08;
                let zIndexValue = total - circularOffset;
                let transitionStyle =
                  "transform 700ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms cubic-bezier(0.22, 1, 0.36, 1)";

                if (isDropping) {
                  transformStyle = "translate3d(0, 128%, 0) rotate(-3deg) scale(0.95)";
                  opacityValue = 0;
                  zIndexValue = total + 20;
                } else if (isRisingStart) {
                  transformStyle = "translate3d(0, 128%, 0) rotate(-3deg) scale(0.95)";
                  opacityValue = 0;
                  zIndexValue = total + 25;
                  transitionStyle = "none";
                } else if (isRisingIn) {
                  transformStyle = "translate3d(0, 0, 0) scale(1) rotate(0deg)";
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
                    className="absolute inset-0 will-change-transform overflow-visible"
                  >
                    {/* Die-Cut Decorative Stickers Overlay (Overlapping & Non-blocking) */}
                    {showStickers && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 z-20 overflow-visible"
                      >
                        {/* 1. Stiker Kiri Atas (Tampil di HP & Desktop) */}
                        <span
                          className={`pointer-events-auto absolute -top-3 -left-1.5 sm:-top-4 sm:-left-6 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full border-[3px] border-white drop-shadow-[0_6px_12px_rgba(20,20,20,0.2)] text-[10px] sm:text-xs font-black uppercase tracking-wider whitespace-nowrap select-none ${theme.topLeftBg} ${theme.topLeftTilt} hover:scale-110 hover:rotate-0 transition-transform duration-300 ease-silky`}
                        >
                          {theme.topLeftText}
                        </span>

                        {/* 2. Stiker Kanan Atas (Desktop md+) */}
                        <span
                          className={`hidden md:inline-flex pointer-events-auto absolute -top-4 right-28 px-3.5 py-1.5 rounded-full bg-[#FCE38A] text-[#18181B] border-[3px] border-white drop-shadow-[0_6px_12px_rgba(20,20,20,0.2)] text-[11px] font-black uppercase tracking-wider whitespace-nowrap select-none ${theme.topRightTilt} hover:scale-110 hover:rotate-0 transition-transform duration-300 ease-silky`}
                        >
                          FREE WISH CARD!
                        </span>

                        {/* 3. Stiker Kucing Hitam Ngintip (Tampil di HP & Desktop, tidak menutupi badge Ready Stock) */}
                        <div
                          className={`pointer-events-auto absolute -top-[36px] right-2 sm:-top-[48px] sm:right-6 w-14 sm:w-20 select-none ${theme.catTilt} hover:-translate-y-1.5 hover:scale-105 transition-transform duration-300 ease-silky`}
                        >
                          <PeekingCatSticker />
                        </div>

                        {/* 4. Stiker Kapsul Sisi Kiri (Desktop md+) */}
                        <span
                          className={`hidden md:inline-flex pointer-events-auto absolute top-1/2 -translate-y-1/2 -left-10 px-3.5 py-1.5 rounded-full bg-[#18181B] text-[#FFF5F8] border-[3px] border-white drop-shadow-[0_6px_14px_rgba(20,20,20,0.26)] text-[10px] font-black uppercase tracking-wider whitespace-nowrap select-none ${theme.sideTilt} hover:scale-110 hover:rotate-0 transition-transform duration-300 ease-silky`}
                        >
                          {theme.sideText}
                        </span>

                        {/* 5. Stiker Ikon Kado/Hati Pojok Kiri Bawah (Desktop md+) */}
                        <div className="hidden md:block pointer-events-auto absolute -bottom-5 -left-6 w-14 select-none animate-peekaboox-float hover:scale-110 transition-transform duration-300 ease-silky">
                          <GiftHeartDieCutSticker />
                        </div>
                      </div>
                    )}

                    <Link
                      href={`/order/${ed.slug}`}
                      onMouseEnter={() => isCurrent && setHoveredCard(true)}
                      onMouseLeave={() => setHoveredCard(false)}
                      onMouseMove={handleMouseMove}
                      className={`group h-full block lg:cursor-none rounded-3xl p-[3px] sm:p-1 bg-gradient-to-br ${theme.frameGradientClass} shadow-soft-elevated overflow-hidden transition-all duration-500 ease-silky hover:-translate-y-1.5 hover:shadow-soft-pink`}
                    >
                      <div className={`h-full flex flex-col rounded-[calc(1.5rem-3px)] sm:rounded-[calc(1.5rem-4px)] ${theme.cardBgClass} overflow-hidden`}>
                        <div className="relative flex-1 min-h-0 w-full overflow-hidden border-b border-[#FAD1DE]/55 bg-[#FAF3E0]">
                          {ed.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={ed.image_url}
                              alt={ed.name}
                              loading="eager"
                              className="w-full h-full object-cover transition-transform duration-700 ease-silky group-hover:scale-[1.04]"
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
                            <span className="px-3.5 py-1.5 sm:px-4 rounded-full glass-dark text-[#FFF5F8] text-xs sm:text-sm font-black tracking-wide shadow-md">
                              {formatRupiah(ed.selling_price)}
                            </span>

                            <div className="flex items-center gap-1.5">
                              {ed.video_url && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-surface text-[#141414] text-[10px] sm:text-[11px] font-black uppercase shadow-xs">
                                  <Play className="w-3 h-3 fill-[#141414]" /> Video
                                </span>
                              )}
                              <span
                                className={`px-3 py-1 rounded-full backdrop-blur-md border border-white/60 shadow-xs text-[10px] sm:text-[11px] font-black uppercase tracking-wider ${
                                  isReady
                                    ? "bg-[#FF85A2]/90 text-[#141414]"
                                    : "bg-[#FAF3E0]/90 text-[#141414]"
                                }`}
                              >
                                {isReady ? `Ready Stock (${ed.max_stock})` : "Pre-Order"}
                              </span>
                            </div>
                          </div>

                          <div className="absolute bottom-2.5 left-3 sm:left-4">
                            <span className="px-2.5 py-0.5 rounded-full glass-surface text-[10px] font-black uppercase tracking-widest text-[#141414] shadow-xs">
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

                          <span className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#141414] text-[#FFB6C1] group-hover:bg-[#FF85A2] group-hover:text-[#141414] text-[11px] sm:text-xs font-black uppercase tracking-wider shrink-0 transition-colors duration-300 ease-silky">
                            Pesan <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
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
                className="w-8 h-8 rounded-full glass-surface flex items-center justify-center text-[#141414] hover:bg-[#FFEBF0] hover:scale-105 active:scale-95 transition-all duration-300 ease-silky shadow-xs"
              >
                <ChevronUp className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-surface shadow-xs">
                {editions.map((ed, idx) => (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Pilih ${ed.name}`}
                    className={`h-2 rounded-full transition-all duration-500 ease-silky ${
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
                className="w-8 h-8 rounded-full glass-surface flex items-center justify-center text-[#141414] hover:bg-[#FFEBF0] hover:scale-105 active:scale-95 transition-all duration-300 ease-silky shadow-xs"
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
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full glass-surface hover:bg-[#FFEBF0]/90 hover:scale-[1.02] active:scale-[0.98] text-[11px] font-extrabold text-[#141414] transition-all duration-300 ease-silky shadow-soft-pink"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#D81B60]" />
                Lihat Semua Edisi ({editions.length})
              </button>
            )}

            <a
              href={whatsappBulkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FAF3E0]/85 backdrop-blur-md border border-[#141414]/10 hover:bg-[#FCE38A]/90 hover:scale-[1.02] active:scale-[0.98] text-[11px] font-extrabold text-[#141414] transition-all duration-300 ease-silky shadow-xs"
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
        className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 w-20 h-20 sm:w-24 sm:h-24 rounded-full glass-surface border border-[#FAD1DE] shadow-soft-pink flex items-center justify-center hover:scale-105 transition-all duration-700 ease-silky ${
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
          <span className="w-8 h-8 rounded-full bg-[#FF85A2] border border-white/70 text-[#141414] flex items-center justify-center shadow-xs">
            <Gift className="w-3.5 h-3.5" />
          </span>
        </span>
      </Link>

      {/* Modal Cara Order */}
      {caraOrderOpen && (
        <div
          onClick={() => setCaraOrderOpen(false)}
          className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-sm flex items-center justify-center p-4 animate-peekaboox-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-3xl bg-[#FAF3E0]/95 backdrop-blur-md border border-white/70 shadow-soft-elevated p-6 space-y-4 animate-peekaboox-modal"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-[#141414]">
                <Sparkles className="w-4 h-4 text-[#D81B60]" />
                Cara Order di {storeName}
              </div>
              <button
                type="button"
                onClick={() => setCaraOrderOpen(false)}
                className="w-8 h-8 rounded-full glass-surface flex items-center justify-center hover:bg-[#FFEBF0] transition-colors duration-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="p-3.5 rounded-2xl bg-white/85 border border-[#FAD1DE]/70 shadow-xs">
                <p className="font-black text-[#141414]">01. Pilih Edisi di Deck</p>
                <p className="text-zinc-600 mt-0.5">
                  Scroll atau swipe untuk menelusuri seluruh koleksi, lalu klik kartu untuk detail
                  &amp; video unboxing.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/85 border border-[#FAD1DE]/70 shadow-xs">
                <p className="font-black text-[#141414]">02. Isi Detail &amp; Wish Card</p>
                <p className="text-zinc-600 mt-0.5">
                  Lengkapi nama pengirim, penerima, ucapan personal, serta add-on kardus pelapis luar
                  jika perlu.
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-white/85 border border-[#FAD1DE]/70 shadow-xs">
                <p className="font-black text-[#141414]">03. Konfirmasi Otomatis via WA</p>
                <p className="text-zinc-600 mt-0.5">
                  Pesanan langsung tersimpan &amp; siap dikonfirmasi ke WhatsApp Admin resmi{" "}
                  {storeName}.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[#141414]/10 flex items-center justify-between gap-3">
              <span className="text-[11px] font-bold text-zinc-600">
                Butuh hampers untuk acara atau perusahaan?
              </span>
              <a
                href={whatsappBulkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141414] text-[#FFB6C1] text-xs font-extrabold hover:bg-[#FF85A2] hover:text-[#141414] transition-colors duration-300 ease-silky shrink-0"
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
          className="fixed inset-0 z-50 bg-[#141414]/45 backdrop-blur-sm flex items-center justify-center p-4 animate-peekaboox-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full max-h-[85dvh] overflow-y-auto rounded-3xl bg-[#FFF5F8]/95 backdrop-blur-md border border-white/70 shadow-soft-elevated p-5 sm:p-6 space-y-4 animate-peekaboox-modal"
          >
            <div className="flex items-center justify-between gap-3 sticky top-0 bg-[#FFF5F8]/90 backdrop-blur-md pb-3 border-b border-[#FAD1DE]/70 z-10">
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
                className="w-8 h-8 rounded-full glass-surface flex items-center justify-center hover:bg-[#FFEBF0] transition-colors duration-200 shrink-0"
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
                    className="group bg-white/90 rounded-2xl border border-[#FAD1DE]/70 hover:border-[#FF85A2] overflow-hidden flex flex-col justify-between transition-all duration-300 ease-silky shadow-xs hover:shadow-soft-pink hover:-translate-y-0.5"
                  >
                    <div className="relative h-44 bg-[#FAF3E0] border-b border-[#FAD1DE]/60 overflow-hidden">
                      {ed.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ed.image_url}
                          alt={ed.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-silky"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#FF85A2]">
                          <Gift className="w-9 h-9" />
                        </div>
                      )}
                      <span
                        className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full backdrop-blur-md border border-white/60 text-[10px] font-black uppercase shadow-xs ${
                          isReady ? "bg-[#FF85A2]/90 text-[#141414]" : "bg-[#FAF3E0]/90 text-[#141414]"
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
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#141414] text-[#FFB6C1] group-hover:bg-[#FF85A2] group-hover:text-[#141414] text-[11px] font-bold shrink-0 transition-colors duration-300 ease-silky">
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
