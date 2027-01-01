"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Gift,
  Heart,
  Play,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { formatRupiah } from "@/lib/bom";
import {
  BRAND_SLOGAN,
  STORE_EMAIL,
  STORE_EMAIL_URL,
  STORE_INSTAGRAM_HANDLE,
  STORE_INSTAGRAM_URL,
  STORE_TIKTOK_HANDLE,
  STORE_TIKTOK_URL,
  STORE_WA_DISPLAY,
  STORE_WA_URL,
} from "@/lib/brand";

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
  comingSoon?: boolean;
}

const FRAME_THEMES = [
  {
    ringClass: "ring-[#FFB3C7]",
    cardBgClass: "bg-gradient-to-b from-[#FFFFFF] to-[#FFF2F6]",
  },
  {
    ringClass: "ring-[#F7CEAC]",
    cardBgClass: "bg-gradient-to-b from-[#FFFFFF] to-[#FFF7EE]",
  },
  {
    ringClass: "ring-[#F4A7C0]",
    cardBgClass: "bg-gradient-to-b from-[#FFFFFF] to-[#FFEBF2]",
  },
];

const STICKER_CONFIG = [
  { src: "/brand/sticker/1.png", className: "-rotate-6 translate-y-0.5" },
  { src: "/brand/sticker/2.png", className: "rotate-3 -translate-y-0.5" },
  { src: "/brand/sticker/3.png", className: "-rotate-2 translate-y-0" },
  { src: "/brand/sticker/4.png", className: "rotate-4 translate-y-1" },
  { src: "/brand/sticker/5.png", className: "-rotate-3 -translate-y-0.5" },
  { src: "/brand/sticker/6.png", className: "rotate-6 translate-y-0.5" },
] as const;

const INTRO_SESSION_KEY = "peekaboox_intro_seen";

function getCircularRel(idx: number, cursor: number, vTotal: number) {
  let rel = (((idx - cursor) % vTotal) + vTotal) % vTotal;
  if (rel > vTotal / 2) rel -= vTotal;
  return rel;
}

function computeCoverflowSlot(rel: number) {
  const absRel = Math.abs(rel);
  const sign = rel === 0 ? 0 : rel > 0 ? 1 : -1;

  // Jarak 92% memisahkan kartu kiri, tengah, dan kanan agar terlihat sebagai 3 kartu terpisah
  const xPct =
    absRel <= 1 ? rel * 92 : sign * (92 + (absRel - 1) * 66);

  // Tengah 1.0, samping mengecil 0.78, lapisan jauh 0.58
  const scale = Math.max(0.58, 1 - Math.min(absRel, 2) * 0.22);
  const yPx = Math.min(absRel, 2) * 10;
  const rotZ = Math.max(-4.5, Math.min(4.5, rel * 2.5));
  const rotY = Math.max(-14, Math.min(14, -rel * 12));

  // Opacity: tengah 1.0, kiri/kanan 0.58, lapisan >= ±2 menjadi 0 agar wrap terjadi tak terlihat
  const opacity =
    absRel <= 1 ? 1 - absRel * 0.42 : 0;

  const zIndex = Math.max(10, Math.round(40 - absRel * 10));

  return { xPct, yPx, scale, rotZ, rotY, opacity, zIndex };
}

export default function PublicEditorialShowcase({
  storeName,
  editions,
  whatsappContactUrl,
  whatsappBulkUrl,
  comingSoon = false,
}: Props) {
  const [{ cursor, prevCursor, waveTick }, setCursorState] = useState({
    cursor: 0,
    prevCursor: 0,
    waveTick: 0,
  });
  const [caraOrderOpen, setCaraOrderOpen] = useState(false);
  const [allEditionsOpen, setAllEditionsOpen] = useState(false);
  const [hoveredCenter, setHoveredCenter] = useState(false);
  const [peekedCatIdx, setPeekedCatIdx] = useState<number | null>(null);

  // Cute Kawaii Gift-Box Preloader state (1x per session)
  const [introProgress, setIntroProgress] = useState(0);
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [preloaderHidden, setPreloaderHidden] = useState(false);

  const cursorRef = useRef<HTMLDivElement>(null);
  const introClosedRef = useRef(false);
  const hideIntroTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const catHeartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const targetPos = useRef({ x: -200, y: -200 });
  const currentPos = useRef({ x: -200, y: -200 });

  const wheelAccumRef = useRef(0);
  const wheelLastAtRef = useRef(0);
  const wheelCooldownUntilRef = useRef(0);
  const touchGestureRef = useRef<{
    startX: number;
    startY: number;
    handled: boolean;
  } | null>(null);

  const total = editions.length;

  // Virtual ring memastikan jumlah kartu >= 6 saat total >= 2 agar sisi kiri & kanan selalu terisi & mengalir mulus tanpa melompat
  const virtualSlots = useMemo(() => {
    if (total === 0) return [];
    if (total === 1) {
      return [{ ed: editions[0], realIdx: 0, vIdx: 0 }];
    }
    const repeats = total === 2 ? 3 : total <= 4 ? 2 : 1;
    const list: { ed: PublicEditionCard; realIdx: number; vIdx: number }[] = [];
    let vIdx = 0;
    for (let r = 0; r < repeats; r++) {
      for (let i = 0; i < total; i++) {
        list.push({ ed: editions[i], realIdx: i, vIdx: vIdx++ });
      }
    }
    return list;
  }, [editions, total]);

  const vTotal = virtualSlots.length;
  const activeVirtualIdx = vTotal > 0 ? ((cursor % vTotal) + vTotal) % vTotal : 0;
  const activeIndex = total > 0 ? ((cursor % total) + total) % total : 0;

  useEffect(() => {
    return () => {
      if (hideIntroTimerRef.current) clearTimeout(hideIntroTimerRef.current);
      if (catHeartTimerRef.current) clearTimeout(catHeartTimerRef.current);
    };
  }, []);

  const triggerCatHeart = useCallback((idx: number) => {
    setPeekedCatIdx(idx);
    if (catHeartTimerRef.current) clearTimeout(catHeartTimerRef.current);
    catHeartTimerRef.current = setTimeout(() => {
      setPeekedCatIdx((curr) => (curr === idx ? null : curr));
    }, 850);
  }, []);

  const closeIntro = useCallback(() => {
    if (introClosedRef.current) return;
    introClosedRef.current = true;
    if (typeof window !== "undefined") {
      sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    }
    setIntroProgress(100);
    setPreloaderDone(true);
    if (hideIntroTimerRef.current) clearTimeout(hideIntroTimerRef.current);
    hideIntroTimerRef.current = setTimeout(() => {
      setPreloaderHidden(true);
    }, 520);
  }, []);

  const stepBy = useCallback(
    (delta: number) => {
      if (total <= 1 || delta === 0) return;
      setCursorState((s) => ({
        prevCursor: s.cursor,
        cursor: s.cursor + delta,
        waveTick: s.waveTick + 1,
      }));
    },
    [total]
  );

  const goNext = useCallback(() => stepBy(1), [stepBy]);
  const goPrev = useCallback(() => stepBy(-1), [stepBy]);

  const jumpToIndex = useCallback(
    (targetIdx: number) => {
      if (total <= 1) return;
      setCursorState((s) => {
        const currMod = ((s.cursor % total) + total) % total;
        let delta = targetIdx - currMod;
        if (delta > total / 2) delta -= total;
        if (delta < -total / 2) delta += total;
        if (delta === 0) return s;
        return {
          prevCursor: s.cursor,
          cursor: s.cursor + delta,
          waveTick: s.waveTick + 1,
        };
      });
    },
    [total]
  );

  // Preloader 1x per sesi: animasi halus 0% -> 100% lalu buka tirai pastel
  useEffect(() => {
    const alreadySeen =
      typeof window !== "undefined" && sessionStorage.getItem(INTRO_SESSION_KEY) === "1";

    if (alreadySeen) {
      const rafId = requestAnimationFrame(() => {
        introClosedRef.current = true;
        setIntroProgress(100);
        setPreloaderDone(true);
        setPreloaderHidden(true);
      });
      return () => cancelAnimationFrame(rafId);
    }

    let rafId = 0;
    let finishTimer: ReturnType<typeof setTimeout> | null = null;
    let startAt: number | null = null;
    const durationMs = 520;

    const step = (now: number) => {
      if (introClosedRef.current) return;
      if (startAt === null) startAt = now;
      const t = Math.min(1, (now - startAt) / durationMs);
      // Ease-in-out halus untuk angka & bar progres
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      setIntroProgress(Math.round(eased * 100));

      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        finishTimer = setTimeout(() => closeIntro(), 90);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, [closeIntro]);

  // Custom smooth floating pill cursor (Desktop hover kartu tengah)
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
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [anyModalOpen, goNext, goPrev, preloaderDone]);

  function handleWheel(e: React.WheelEvent) {
    if (!preloaderDone || anyModalOpen || total <= 1) return;

    const primaryDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;

    const now = Date.now();
    const gap = now - wheelLastAtRef.current;
    wheelLastAtRef.current = now;

    if (
      gap > 140 ||
      (wheelAccumRef.current !== 0 && Math.sign(primaryDelta) !== Math.sign(wheelAccumRef.current))
    ) {
      wheelAccumRef.current = 0;
    }

    if (now < wheelCooldownUntilRef.current && Math.abs(primaryDelta) < 48) return;
    if (now < wheelCooldownUntilRef.current - 120) return;

    wheelAccumRef.current += primaryDelta;
    if (Math.abs(wheelAccumRef.current) < 26) return;

    const dir = wheelAccumRef.current > 0 ? 1 : -1;
    wheelAccumRef.current = 0;
    wheelCooldownUntilRef.current = now + 260;

    if (dir > 0) goNext();
    else goPrev();
  }

  function handleTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    if (!t) return;
    touchGestureRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      handled: false,
    };
  }

  function handleTouchMove(e: React.TouchEvent) {
    const g = touchGestureRef.current;
    if (!preloaderDone || anyModalOpen || !g || g.handled || total <= 1) return;
    const t = e.touches[0];
    if (!t) return;

    const dx = t.clientX - g.startX;
    const dy = g.startY - t.clientY;

    if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) > 28) {
      g.handled = true;
      if (dx > 0) goPrev();
      else goNext();
    } else if (dy > 34 && Math.abs(dy) > Math.abs(dx)) {
      g.handled = true;
      goNext();
    }
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const g = touchGestureRef.current;
    touchGestureRef.current = null;

    if (!preloaderDone || anyModalOpen || !g || g.handled || total <= 1) return;
    const t = e.changedTouches[0];
    if (!t) return;

    const dx = t.clientX - g.startX;
    const dy = g.startY - t.clientY;
    if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dx) > 22) {
      if (dx > 0) goPrev();
      else goNext();
    } else if (dy > 28 && Math.abs(dy) > Math.abs(dx)) {
      goNext();
    }
  }

  function handleMouseMove(e: React.MouseEvent) {
    targetPos.current.x = e.clientX;
    targetPos.current.y = e.clientY;
  }

  return (
    <div
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="pb-home-lock bg-kawaii-blush h-dvh w-full overflow-x-clip overflow-y-hidden flex flex-col justify-between text-[#5E2338] selection:bg-[#FF85A2]/35 relative"
    >
      {/* Aura Pastel Halus */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-20 w-72 h-72 rounded-full bg-[#FFD1E3]/45 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-16 w-80 h-80 rounded-full bg-[#FFE3C8]/50 blur-3xl"
      />

      {/* KAWAII GIFT-BOX PEEK PRELOADER */}
      {!preloaderHidden && (
        <div
          aria-hidden={preloaderDone}
          style={{
            clipPath: preloaderDone ? "inset(0% 0% 100% 0%)" : "inset(0% 0% 0% 0%)",
            transition: "clip-path 520ms cubic-bezier(0.76, 0, 0.24, 1)",
          }}
          className={`pb-motion-reduce-safe bg-kawaii-blush fixed inset-0 z-50 overflow-hidden flex flex-col items-center justify-center px-6 ${
            preloaderDone ? "pointer-events-none" : ""
          }`}
        >
          {/* Glow Pastel Latar Preloader */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 w-80 h-80 rounded-full bg-[#FFC2D4]/50 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -left-16 w-80 h-80 rounded-full bg-[#FFE2C6]/60 blur-3xl"
          />

          <div className="relative z-10 flex flex-col items-center text-center max-w-xs w-full animate-peekaboox-pop">
            {/* Aura Lingkaran + Dekorasi Hati & Kilau Mengambang */}
            <div className="relative flex items-center justify-center mb-3">
              <div
                aria-hidden="true"
                className="absolute w-40 h-40 sm:w-48 sm:h-48 rounded-full bg-white/80 border-2 border-[#FFD6E5] shadow-[0_18px_45px_-14px_rgba(255,117,159,0.42)]"
              />
              <Heart
                aria-hidden="true"
                className="animate-peekaboox-float absolute -top-2 -left-4 w-5 h-5 fill-[#FF85A2] text-[#FF85A2] drop-shadow-xs"
              />
              <Sparkles
                aria-hidden="true"
                className="animate-peekaboox-float absolute top-2 -right-5 w-5 h-5 text-[#E86D92]"
              />
              <Heart
                aria-hidden="true"
                className="animate-peekaboox-float absolute bottom-3 -right-3 w-3.5 h-3.5 fill-[#FFB3C7] text-[#FFB3C7]"
              />

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-box+cat.png"
                alt={storeName}
                className="animate-peekaboox-float relative z-10 w-36 sm:w-44 h-auto object-contain select-none drop-shadow-[0_10px_18px_rgba(142,41,73,0.16)]"
              />
            </div>

            {/* Logo Teks PeekaBoox */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-text-only.png"
              alt={storeName}
              className="h-11 sm:h-13 w-auto object-contain select-none drop-shadow-[0_2px_6px_rgba(255,133,162,0.28)]"
            />

            <p className="font-display text-xs sm:text-[13px] font-medium text-[#8E2949] mt-1">
              {BRAND_SLOGAN}
            </p>

            {/* Candy Progress Bar */}
            <div className="w-52 sm:w-56 mt-5">
              <div className="h-3 w-full rounded-full bg-white border-2 border-[#FFD1E3] p-0.5 shadow-2xs overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF9BB7] via-[#FF759F] to-[#8E2949] transition-[width] duration-75 ease-linear"
                  style={{ width: `${introProgress}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-[#8E2949]/80 px-0.5">
                <span>Menyiapkan hampers lucu...</span>
                <span className="tabular-nums text-[#8E2949]">{introProgress}%</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={closeIntro}
            className="cursor-pointer min-h-[40px] absolute bottom-6 right-5 sm:bottom-8 sm:right-7 z-20 inline-flex items-center px-4 py-2 rounded-full bg-white/90 border-2 border-[#FFD1E3] text-[#8E2949] hover:bg-[#8E2949] hover:text-white hover:border-[#8E2949] active:scale-95 text-xs font-bold shadow-2xs transition-all duration-200 ease-silky"
          >
            Lewati
          </button>
        </div>
      )}

      {/* Soft Candy Berry Floating Pill Cursor (Desktop Hover Kartu Tengah) */}
      <div
        ref={cursorRef}
        aria-hidden="true"
        className={`hidden lg:flex fixed top-0 left-0 z-50 pointer-events-none items-center gap-2 px-4 py-2 rounded-full bg-[#8E2949] text-white border-2 border-[#FFD1E3] shadow-soft-pink text-xs font-bold whitespace-nowrap transition-opacity duration-200 ease-silky ${
          hoveredCenter && !anyModalOpen && preloaderDone ? "opacity-100" : "opacity-0"
        }`}
      >
        <Heart className="w-3 h-3 fill-[#FF9BB7] text-[#FF9BB7]" />
        <span>{comingSoon ? "Segera Buka • Lihat Isi" : "Lihat Detail"}</span>
      </div>

      {/* Wrapper Konten Utama dengan Staggered Entrance */}
      <div className="relative z-10 h-full w-full flex flex-col justify-between">
        {/* 1. Navbar Melayang Kawaii-Minimal */}
        <header
          className={`pb-motion-reduce-safe shrink-0 z-30 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] delay-[40ms] ${
            preloaderDone ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2"
          }`}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3 pb-1 md:py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <Link
              href="/"
              className="order-1 flex items-center group shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2]"
              aria-label={storeName}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-text-only.png"
                alt={storeName}
                className="h-11 sm:h-12 md:h-14 w-auto object-contain group-hover:scale-105 transition-transform duration-300 ease-silky drop-shadow-[0_2px_6px_rgba(255,133,162,0.28)]"
              />
            </Link>

            <nav
              aria-label="Navigasi utama"
              className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-center"
            >
              <div className="inline-flex items-center gap-1 sm:gap-1.5 px-2 py-1 rounded-full bg-white/90 backdrop-blur-md border-2 border-[#FFD6E5] shadow-[0_8px_24px_-12px_rgba(255,133,162,0.45)] text-xs font-bold text-[#6D213C]">
                <button
                  type="button"
                  onClick={() => {
                    setCaraOrderOpen(false);
                    jumpToIndex(0);
                  }}
                  className="cursor-pointer px-3.5 py-1.5 rounded-full bg-[#FFE2EC] text-[#8E2949] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-colors duration-200"
                >
                  Katalog
                </button>
                <Link
                  href="/cek-pesanan"
                  className="px-3.5 py-1.5 rounded-full text-[#7D4459] hover:text-[#8E2949] hover:bg-[#FFF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-colors duration-200"
                >
                  Cek Pesanan
                </Link>
                <button
                  type="button"
                  onClick={() => setCaraOrderOpen(true)}
                  className="cursor-pointer px-3.5 py-1.5 rounded-full text-[#7D4459] hover:text-[#8E2949] hover:bg-[#FFF4F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-colors duration-200"
                >
                  Cara Order
                </button>
              </div>
            </nav>

            <a
              href={whatsappContactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="order-2 sm:order-3 min-h-[40px] inline-flex items-center justify-center px-5 py-2 rounded-full bg-[#8E2949] text-white border-2 border-[#8E2949] shadow-[0_3px_0_#FFD1E3] hover:bg-[#FF85A2] hover:text-[#4A1527] hover:border-[#FF85A2] active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] text-xs font-bold tracking-wide transition-all duration-200 ease-silky"
            >
              Hubungi Kami
            </a>
          </div>
        </header>

        {/* 2. Hero Header dengan Ribbon Slogan Senada Logo */}
        <section
          className={`pb-motion-reduce-safe shrink-0 text-center px-4 pt-1 md:pt-2 pb-0.5 flex flex-col items-center transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] delay-[110ms] ${
            preloaderDone ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
          }`}
        >
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/95 border-2 border-[#FFC2D4] text-[#8E2949] font-display font-medium text-[11px] sm:text-xs shadow-[0_3px_10px_-4px_rgba(255,133,162,0.45)]">
            <Heart aria-hidden="true" className="w-3 h-3 fill-[#FF759F] text-[#FF759F]" />
            <span>{BRAND_SLOGAN}</span>
            <Heart aria-hidden="true" className="w-3 h-3 fill-[#FF759F] text-[#FF759F]" />
          </span>
          <h1 className="font-display text-[1.95rem] sm:text-4xl md:text-[3rem] font-semibold tracking-tight leading-[1.06] text-[#8E2949] mt-1.5 drop-shadow-[0_2px_0_#FFE0EC]">
            Koleksi Hampers
          </h1>
          {comingSoon && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#8E2949] text-white border border-white/80 text-[11px] font-bold shadow-xs">
              Segera Buka — Katalog dapat dilihat, pemesanan belum dibuka
            </p>
          )}
        </section>

        {/* 3. Centered Coverflow Carousel (Kiri Redup — Tengah Aktif — Kanan Redup) */}
        <main
          className={`pb-motion-reduce-safe flex-1 min-h-0 w-full max-w-6xl mx-auto px-4 flex flex-col items-center justify-center relative overflow-visible transition-all duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] delay-[170ms] ${
            preloaderDone ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
          }`}
        >
          {editions.length === 0 ? (
            <div className="w-full max-w-xl bg-white rounded-3xl border-[4px] border-white ring-2 ring-[#FFC2D4] p-10 text-center shadow-soft-pink">
              <Gift aria-hidden="true" className="w-10 h-10 text-[#FF85A2] mx-auto mb-3" />
              <p className="font-display font-semibold text-lg text-[#8E2949]">
                Belum ada edisi hampers yang aktif saat ini.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop 2 produk berdampingan (tidak mengulang kartu dalam carousel) */}
              {total === 2 && (
                <div
                  onMouseMove={handleMouseMove}
                  onMouseLeave={() => setHoveredCenter(false)}
                  className="hidden md:block group/deck relative isolate mt-12 w-full max-w-[820px] px-4 overflow-visible"
                >
                  <div
                    aria-hidden="true"
                    style={{ zIndex: 0 }}
                    className="pointer-events-none absolute left-0 right-0 bottom-full -mb-5 flex items-end justify-center gap-2.5 px-1 overflow-visible transition-transform duration-300 ease-silky group-hover/deck:-translate-y-1"
                  >
                    {STICKER_CONFIG.map((sticker, sIdx) => {
                      const waveClass =
                        waveTick === 0
                          ? ""
                          : waveTick % 2 === 1
                            ? "animate-peekaboox-cat-wave-a"
                            : "animate-peekaboox-cat-wave-b";
                      const isPeeked = peekedCatIdx === sIdx;
                      return (
                        <span
                          key={`side-${sticker.src}`}
                          onMouseEnter={() => triggerCatHeart(sIdx)}
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerCatHeart(sIdx);
                          }}
                          style={{
                            animationDelay: waveTick > 0 ? `${sIdx * 45}ms` : undefined,
                          }}
                          className={`pointer-events-auto cursor-pointer relative inline-flex items-end justify-center ${waveClass}`}
                        >
                          {isPeeked && (
                            <Heart className="animate-peekaboox-heart-pop pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 w-3.5 h-3.5 fill-[#FF759F] text-[#FF759F] drop-shadow-2xs" />
                          )}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={sticker.src}
                            alt=""
                            loading="eager"
                            className={`w-16 lg:w-[70px] h-auto object-contain bg-transparent select-none drop-shadow-[0_4px_10px_rgba(142,41,73,0.16)] transition-transform duration-200 ease-silky hover:-translate-y-1.5 hover:scale-110 ${
                              isPeeked ? "-translate-y-2 scale-110" : ""
                            } ${sticker.className} ${
                              sIdx % 2 === 0 ? "opacity-95" : "opacity-100"
                            }`}
                          />
                        </span>
                      );
                    })}
                  </div>

                  <div className="relative z-10 grid grid-cols-2 gap-6">
                    {editions.map((ed, realIdx) => {
                      const theme = FRAME_THEMES[realIdx % FRAME_THEMES.length];
                      const isReady = ed.max_stock > 0;
                      return (
                        <Link
                          key={`grid-${ed.id}`}
                          href={`/order/${ed.slug}`}
                          onMouseEnter={() => setHoveredCenter(true)}
                          onMouseLeave={() => setHoveredCenter(false)}
                          className={`relative group h-[min(49dvh,430px)] block rounded-[32px] border-[5px] border-white ring-2 ${theme.ringClass} ${theme.cardBgClass} p-3.5 shadow-[0_22px_50px_-14px_rgba(255,117,159,0.42)] hover:shadow-[0_26px_54px_-12px_rgba(255,117,159,0.58)] hover:-translate-y-1 overflow-hidden focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FF85A2] transition-all duration-300 lg:cursor-none`}
                        >
                          <div className="h-full flex flex-col">
                            <div className="relative flex-1 min-h-0 w-full overflow-hidden rounded-[24px] ring-1 ring-[#FFD6E5]/80 bg-[#FFF4EB]">
                              {ed.image_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={ed.image_url}
                                  alt={ed.name}
                                  loading="eager"
                                  className="w-full h-full object-cover transition-transform duration-700 ease-silky group-hover:scale-[1.04]"
                                />
                              ) : (
                                <div className="w-full h-full bg-gradient-to-br from-[#FFEBF2] via-[#FFF9F4] to-[#FFD6E5] flex flex-col items-center justify-center gap-2 p-6 text-center">
                                  <Gift aria-hidden="true" className="w-10 h-10 text-[#8E2949]" />
                                  <span className="font-display font-medium text-base text-[#8E2949]">
                                    {storeName} Curated Edition
                                  </span>
                                </div>
                              )}

                              <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-1.5">
                                <span className="px-3 py-1 rounded-full bg-[#8E2949] text-white border-2 border-white/90 text-sm font-bold tabular-nums shadow-sm">
                                  {formatRupiah(ed.selling_price)}
                                </span>
                                <span
                                  className={`px-2.5 py-1 rounded-full border-2 border-white/90 shadow-xs text-[11px] font-bold ${
                                    isReady
                                      ? "bg-[#FF9BB7] text-[#4A1527]"
                                      : "bg-[#FFF3E6] text-[#8E2949]"
                                  }`}
                                >
                                  {isReady ? `Ready (${ed.max_stock})` : "Pre-Order"}
                                </span>
                              </div>
                            </div>

                            <div className="shrink-0 px-2 pt-3 pb-1 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <h2 className="font-display text-lg lg:text-xl font-semibold tracking-tight leading-snug text-[#6D213C]">
                                  {ed.name}
                                </h2>
                                <p className="text-xs text-[#7D4459] font-medium leading-snug mt-0.5">
                                  {ed.description || ed.item_names.join(" • ")}
                                </p>
                              </div>

                              <span
                                className={`relative overflow-hidden inline-flex items-center justify-center px-4 py-2 rounded-full text-xs font-bold shrink-0 transition-all duration-200 ease-silky ${
                                  comingSoon
                                    ? "bg-[#F3E5EA] text-[#8E2949]/75 border border-[#E6B2C3]"
                                    : "bg-[#8E2949] text-white shadow-[0_3px_0_#FFD1E3] group-hover:bg-[#FF85A2] group-hover:text-[#4A1527]"
                                }`}
                              >
                                <span className="relative z-10">
                                  {comingSoon ? "Segera Buka" : "Pesan"}
                                </span>
                              </span>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}

              <div
                onMouseMove={handleMouseMove}
                onMouseLeave={() => setHoveredCenter(false)}
                className={`${
                  total === 2 ? "md:hidden " : ""
                }group/deck relative isolate ${
                  comingSoon ? "mt-6 sm:mt-8 md:mt-10" : "mt-9 sm:mt-11 md:mt-12"
                } w-[66vw] max-w-[258px] sm:w-[340px] sm:max-w-[340px] md:w-[390px] md:max-w-[390px] h-[min(42dvh,335px)] sm:h-[min(45dvh,385px)] md:h-[min(49dvh,435px)] overflow-visible`}
              >
              {/* Barisan 6 Stiker Kucing Mengintip — selalu berada di belakang seluruh kotak produk */}
              <div
                aria-hidden="true"
                style={{ zIndex: 0 }}
                className="pointer-events-none absolute left-0 right-0 bottom-full -mb-3 sm:-mb-4 md:-mb-5 flex items-end justify-center gap-0.5 sm:gap-1.5 md:gap-2 px-1 overflow-visible transition-transform duration-300 ease-silky group-hover/deck:-translate-y-1"
              >
                {STICKER_CONFIG.map((sticker, sIdx) => {
                  const waveClass =
                    waveTick === 0
                      ? ""
                      : waveTick % 2 === 1
                        ? "animate-peekaboox-cat-wave-a"
                        : "animate-peekaboox-cat-wave-b";
                  const isPeeked = peekedCatIdx === sIdx;
                  return (
                    <span
                      key={sticker.src}
                      onMouseEnter={() => triggerCatHeart(sIdx)}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerCatHeart(sIdx);
                      }}
                      style={{
                        animationDelay: waveTick > 0 ? `${sIdx * 45}ms` : undefined,
                      }}
                      className={`pointer-events-auto cursor-pointer relative inline-flex items-end justify-center ${waveClass}`}
                    >
                      {isPeeked && (
                        <Heart className="animate-peekaboox-heart-pop pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 w-3.5 h-3.5 fill-[#FF759F] text-[#FF759F] drop-shadow-2xs" />
                      )}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={sticker.src}
                        alt=""
                        loading="eager"
                        className={`w-10 sm:w-13 md:w-16 lg:w-[70px] h-auto object-contain bg-transparent select-none drop-shadow-[0_4px_10px_rgba(142,41,73,0.16)] transition-transform duration-200 ease-silky hover:-translate-y-1.5 hover:scale-110 ${
                          isPeeked ? "-translate-y-2 scale-110" : ""
                        } ${sticker.className} ${
                          sIdx % 2 === 0 ? "opacity-95" : "opacity-100"
                        }`}
                      />
                    </span>
                  );
                })}
              </div>

              {virtualSlots.map(({ ed, realIdx, vIdx }) => {
                const theme = FRAME_THEMES[realIdx % FRAME_THEMES.length];
                const isReady = ed.max_stock > 0;
                const isCenter = vIdx === activeVirtualIdx;

                const rel = vTotal === 1 ? 0 : getCircularRel(vIdx, cursor, vTotal);
                const prevRel =
                  vTotal === 1 ? 0 : getCircularRel(vIdx, prevCursor, vTotal);
                const slot = computeCoverflowSlot(rel);
                const isVisibleInDeck = vTotal === 1 || Math.abs(rel) <= 1;
                const isWrapping = vTotal > 1 && Math.abs(rel - prevRel) > 2.2;

                return (
                  <div
                    key={`${ed.id}__v${vIdx}`}
                    aria-hidden={!isVisibleInDeck}
                    style={{
                      transform: `perspective(1200px) translate3d(${slot.xPct.toFixed(2)}%, ${slot.yPx.toFixed(1)}px, 0) scale(${slot.scale.toFixed(3)}) rotateY(${slot.rotY.toFixed(1)}deg) rotateZ(${slot.rotZ.toFixed(2)}deg)`,
                      opacity: slot.opacity,
                      zIndex: slot.zIndex,
                      pointerEvents: isVisibleInDeck ? "auto" : "none",
                      transition: isWrapping
                        ? "none"
                        : "transform 650ms cubic-bezier(0.65, 0, 0.35, 1), opacity 650ms cubic-bezier(0.65, 0, 0.35, 1)",
                      willChange: "transform, opacity",
                    }}
                    className="absolute inset-0 origin-center overflow-visible"
                  >
                    <Link
                      href={`/order/${ed.slug}`}
                      tabIndex={isCenter ? 0 : -1}
                      onClick={(e) => {
                        if (!isCenter && vTotal > 1) {
                          e.preventDefault();
                          const delta = getCircularRel(vIdx, cursor, vTotal);
                          if (delta !== 0) stepBy(delta);
                        }
                      }}
                      onMouseEnter={() => setHoveredCenter(isCenter)}
                      onMouseLeave={() => setHoveredCenter(false)}
                      className={`relative group h-full block rounded-[32px] border-[4px] sm:border-[5px] border-white ring-2 ${theme.ringClass} ${theme.cardBgClass} p-2.5 sm:p-3.5 shadow-[0_22px_50px_-14px_rgba(255,117,159,0.42)] overflow-hidden focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FF85A2] transition-[box-shadow] duration-300 ${
                        isCenter
                          ? "lg:cursor-none hover:shadow-[0_26px_54px_-12px_rgba(255,117,159,0.58)]"
                          : "cursor-pointer"
                      }`}
                    >
                      <div className="h-full flex flex-col">
                        {/* Area Foto Inset Membulat Empuk */}
                        <div className="relative flex-1 min-h-0 w-full overflow-hidden rounded-[22px] sm:rounded-[24px] ring-1 ring-[#FFD6E5]/80 bg-[#FFF4EB]">
                          {ed.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={ed.image_url}
                              alt={ed.name}
                              loading="eager"
                              className="w-full h-full object-cover transition-transform duration-700 ease-silky group-hover:scale-[1.04]"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#FFEBF2] via-[#FFF9F4] to-[#FFD6E5] flex flex-col items-center justify-center gap-2 p-6 text-center">
                              <Gift aria-hidden="true" className="w-10 h-10 text-[#8E2949]" />
                              <span className="font-display font-medium text-base text-[#8E2949]">
                                {storeName} Curated Edition
                              </span>
                            </div>
                          )}

                          {/* Top Candy Pills */}
                          <div className="absolute top-2.5 left-2.5 right-2.5 sm:top-3 sm:left-3 sm:right-3 flex flex-wrap items-center justify-between gap-1.5">
                            <span className="px-3 py-1 rounded-full bg-[#8E2949] text-white border-2 border-white/90 text-xs sm:text-sm font-bold tabular-nums shadow-sm">
                              {formatRupiah(ed.selling_price)}
                            </span>

                            <div className="flex items-center gap-1.5">
                              {ed.video_url && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 border-2 border-[#FFD1E3] text-[#8E2949] text-[10px] sm:text-[11px] font-bold shadow-xs">
                                  <Play aria-hidden="true" className="w-2.5 h-2.5 fill-[#8E2949]" /> Video
                                </span>
                              )}
                              <span
                                className={`px-2.5 py-1 rounded-full border-2 border-white/90 shadow-xs text-[10px] sm:text-[11px] font-bold ${
                                  isReady
                                    ? "bg-[#FF9BB7] text-[#4A1527]"
                                    : "bg-[#FFF3E6] text-[#8E2949]"
                                }`}
                              >
                                {isReady ? `Ready (${ed.max_stock})` : "Pre-Order"}
                              </span>
                            </div>
                          </div>

                          {/* Counter Pill Lembut */}
                          <div className="absolute bottom-2.5 left-2.5 sm:left-3">
                            <span className="px-2.5 py-0.5 rounded-full bg-white/92 border border-[#FFD1E3] text-[10.5px] font-bold tabular-nums text-[#8E2949] shadow-2xs">
                              {String(realIdx + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
                            </span>
                          </div>
                        </div>

                        {/* Info Menyatu di Bawah Foto */}
                        <div className="shrink-0 px-1.5 pt-2.5 pb-0.5 sm:px-2 sm:pt-3 sm:pb-1 flex items-center justify-between gap-2.5">
                          <div className="min-w-0">
                            <h2 className="font-display text-base sm:text-xl font-semibold tracking-tight leading-snug text-[#6D213C]">
                              {ed.name}
                            </h2>
                            <p className="text-[11px] sm:text-xs text-[#7D4459] font-medium leading-snug mt-0.5">
                              {ed.description || ed.item_names.join(" • ")}
                            </p>
                          </div>

                          <span
                            className={`relative overflow-hidden inline-flex items-center justify-center px-4 sm:px-5 py-1.5 sm:py-2 rounded-full text-xs font-bold shrink-0 transition-all duration-200 ease-silky ${
                              comingSoon
                                ? "bg-[#F3E5EA] text-[#8E2949]/75 border border-[#E6B2C3]"
                                : "bg-[#8E2949] text-white shadow-[0_3px_0_#FFD1E3] group-hover:bg-[#FF85A2] group-hover:text-[#4A1527]"
                            }`}
                          >
                            {isCenter && !comingSoon && (
                              <span
                                aria-hidden="true"
                                className="animate-peekaboox-gloss pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent"
                              />
                            )}
                            <span className="relative z-10">
                              {comingSoon ? "Segera Buka" : isCenter ? "Pesan" : "Lihat"}
                            </span>
                          </span>
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
              </div>
            </>
          )}
        </main>

        {/* 4. Kontrol Carousel Kiri-Kanan & Jelly Pills Bawah */}
        <footer
          className={`pb-motion-reduce-safe shrink-0 mt-3 md:mt-4 px-4 sm:px-6 pb-3 sm:pb-4 pt-1 flex flex-col items-center gap-2 z-20 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] delay-[240ms] ${
            preloaderDone ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
          }`}
        >
          {total > 1 && (
            <div className={total === 2 ? "flex items-center gap-2.5 md:hidden" : "flex items-center gap-2.5"}>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Produk sebelumnya"
                className="cursor-pointer w-11 h-11 rounded-full bg-white border-2 border-[#FFD1E3] shadow-[0_3px_0_#FFE4EE] flex items-center justify-center text-[#8E2949] hover:bg-[#8E2949] hover:text-white hover:border-[#8E2949] active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-200 ease-silky"
              >
                <ChevronLeft aria-hidden="true" className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-white/95 border-2 border-[#FFD1E3] shadow-2xs">
                {editions.map((ed, idx) => (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => jumpToIndex(idx)}
                    aria-label={`Pilih ${ed.name}`}
                    aria-current={idx === activeIndex ? "true" : undefined}
                    className="cursor-pointer min-w-[28px] min-h-[28px] flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2]"
                  >
                    <span
                      className={`h-2 rounded-full transition-all duration-300 ease-silky ${
                        idx === activeIndex
                          ? "w-6 bg-[#8E2949]"
                          : "w-2 bg-[#FFB3C7] hover:bg-[#FF85A2]"
                      }`}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={goNext}
                aria-label="Produk berikutnya"
                className="cursor-pointer w-11 h-11 rounded-full bg-white border-2 border-[#FFD1E3] shadow-[0_3px_0_#FFE4EE] flex items-center justify-center text-[#8E2949] hover:bg-[#8E2949] hover:text-white hover:border-[#8E2949] active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-200 ease-silky"
              >
                <ChevronRight aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {editions.length > 0 && (
              <button
                type="button"
                onClick={() => setAllEditionsOpen(true)}
                className="cursor-pointer min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white border-2 border-[#FFD1E3] shadow-[0_3px_0_#FFE4EE] text-[#6D213C] hover:bg-[#FFEBF2] hover:border-[#FF85A2] text-xs font-bold active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-200 ease-silky"
              >
                <Heart aria-hidden="true" className="w-3.5 h-3.5 fill-[#FF85A2] text-[#FF85A2]" />
                <span>Lihat Semua Edisi ({editions.length})</span>
              </button>
            )}

            <a
              href={whatsappBulkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-[#FFF7EE] border-2 border-[#FAD8C0] shadow-[0_3px_0_#FDE7D6] text-[#7A3B2E] hover:bg-[#8E2949] hover:text-white hover:border-[#8E2949] text-xs font-bold active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-200 ease-silky"
            >
              Order Kantor / Event (&gt;10 Box)
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 text-[11px] font-semibold text-[#7D4459]">
            <a
              href={STORE_WA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#8E2949] underline-offset-2 hover:underline"
            >
              WA {STORE_WA_DISPLAY}
            </a>
            <span aria-hidden="true" className="text-[#E6B2C3]">•</span>
            <a
              href={STORE_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#8E2949] underline-offset-2 hover:underline"
            >
              IG {STORE_INSTAGRAM_HANDLE}
            </a>
            <span aria-hidden="true" className="text-[#E6B2C3]">•</span>
            <a
              href={STORE_TIKTOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#8E2949] underline-offset-2 hover:underline"
            >
              TikTok {STORE_TIKTOK_HANDLE}
            </a>
            <span aria-hidden="true" className="text-[#E6B2C3]">•</span>
            <a
              href={STORE_EMAIL_URL}
              className="hover:text-[#8E2949] underline-offset-2 hover:underline"
            >
              {STORE_EMAIL}
            </a>
          </div>
        </footer>
      </div>

      {/* Rotating Circular Badge di Pojok Kanan Bawah (Desktop md+) */}
      <Link
        href="/cek-pesanan"
        aria-label="PeekaBoox — Gifts that keep on giving"
        className={`group hidden md:flex fixed bottom-5 right-6 z-30 w-22 h-22 rounded-full bg-white/95 border-2 border-[#FFD1E3] shadow-soft-pink items-center justify-center hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-700 ease-silky ${
          preloaderDone ? "opacity-100 scale-100" : "opacity-0 scale-90"
        }`}
      >
        <svg viewBox="0 0 120 120" aria-hidden="true" className="animate-peekaboox-spin w-full h-full p-1">
          <defs>
            <path
              id="peekabooxBadgePath"
              d="M 60, 60 m -41, 0 a 41,41 0 1,1 82,0 a 41,41 0 1,1 -82,0"
            />
          </defs>
          <text
            fill="#8E2949"
            fontSize="8.4"
            fontWeight="700"
            letterSpacing="1.1"
            textLength="250"
            lengthAdjust="spacing"
            className="uppercase font-display"
          >
            <textPath href="#peekabooxBadgePath" startOffset="0%">
              PEEKABOOX • GIFTS THAT KEEP ON GIVING •
            </textPath>
          </text>
        </svg>
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="w-8 h-8 rounded-full bg-[#FF85A2] border-2 border-white text-[#4A1527] flex items-center justify-center shadow-xs">
            <Gift aria-hidden="true" className="w-3.5 h-3.5" />
          </span>
        </span>
      </Link>

      {/* Modal Cara Order */}
      {caraOrderOpen && (
        <div
          onClick={() => setCaraOrderOpen(false)}
          className="fixed inset-0 z-50 bg-[#3B1726]/45 backdrop-blur-sm flex items-center justify-center p-4 animate-peekaboox-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-3xl bg-[#FFF8FA] border-2 border-[#FFD1E3] shadow-soft-elevated p-6 sm:p-7 space-y-5 animate-peekaboox-modal"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#8E2949] flex items-center gap-1.5">
                  <Sparkles aria-hidden="true" className="w-3.5 h-3.5 text-[#FF85A2]" />
                  Panduan Pemesanan
                </p>
                <h2 className="font-display text-2xl font-semibold text-[#6D213C] mt-0.5">
                  Cara Order di {storeName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCaraOrderOpen(false)}
                aria-label="Tutup panduan"
                className="cursor-pointer w-11 h-11 rounded-full bg-white border-2 border-[#FFD1E3] flex items-center justify-center text-[#8E2949] hover:bg-[#FFEBF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-colors"
              >
                <X aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm">
              <div
                style={{ animationDelay: "60ms" }}
                className="animate-peekaboox-stagger p-4 rounded-2xl bg-white border border-[#FFD6E5] flex gap-3.5 shadow-2xs"
              >
                <span className="w-7 h-7 rounded-full bg-[#FFE2EC] text-[#8E2949] font-display font-bold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <p className="font-bold text-[#6D213C]">1. Pilih Edisi Hampers</p>
                  <p className="text-[#7D4459] mt-0.5 leading-relaxed">
                    Pilih edisi hampers favoritmu di katalog, lalu buka halaman detail untuk melihat
                    rincian isi hadiah di dalamnya.
                  </p>
                </div>
              </div>
              <div
                style={{ animationDelay: "120ms" }}
                className="animate-peekaboox-stagger p-4 rounded-2xl bg-white border border-[#FFD6E5] flex gap-3.5 shadow-2xs"
              >
                <span className="w-7 h-7 rounded-full bg-[#FFE2EC] text-[#8E2949] font-display font-bold text-xs flex items-center justify-center shrink-0">
                  2
                </span>
                <div>
                  <p className="font-bold text-[#6D213C]">2. Isi Form &amp; Wish Card</p>
                  <p className="text-[#7D4459] mt-0.5 leading-relaxed">
                    Lengkapi data pengirim, penerima, alamat lengkap, serta ucapan gratis untuk wish
                    card.
                  </p>
                </div>
              </div>
              <div
                style={{ animationDelay: "180ms" }}
                className="animate-peekaboox-stagger p-4 rounded-2xl bg-white border border-[#FFD6E5] flex gap-3.5 shadow-2xs"
              >
                <span className="w-7 h-7 rounded-full bg-[#FFE2EC] text-[#8E2949] font-display font-bold text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <p className="font-bold text-[#6D213C]">3. Konfirmasi Ongkir &amp; Bayar QRIS</p>
                  <p className="text-[#7D4459] mt-0.5 leading-relaxed">
                    Lanjut ke WhatsApp agar admin menghitung ongkir &amp; total tagihan, lalu bayar
                    pakai QRIS {storeName} dan kirim bukti transfer di chat WhatsApp.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#7D4459]">
                Butuh hampers untuk acara atau perusahaan?
              </span>
              <a
                href={whatsappBulkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] inline-flex items-center justify-center px-5 py-2 rounded-full bg-[#8E2949] text-white shadow-[0_3px_0_#FFD1E3] hover:bg-[#FF85A2] hover:text-[#4A1527] text-xs font-bold transition-colors duration-200 shrink-0"
              >
                Order Kantor (&gt;10 Box)
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Modal Quick Grid: Semua Edisi */}
      {allEditionsOpen && (
        <div
          onClick={() => setAllEditionsOpen(false)}
          onWheel={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 bg-[#3B1726]/45 backdrop-blur-sm flex items-center justify-center p-4 animate-peekaboox-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#FFF8FA] border-2 border-[#FFD1E3] shadow-soft-elevated p-5 sm:p-7 space-y-5 animate-peekaboox-modal"
          >
            <div className="flex items-center justify-between gap-3 sticky top-0 bg-[#FFF8FA]/95 backdrop-blur-md pb-3 border-b border-[#FFD6E5] z-10">
              <div>
                <p className="text-xs font-bold text-[#8E2949]">
                  Katalog Lengkap • {storeName}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#6D213C] mt-0.5">
                  Semua Edisi Hampers ({editions.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAllEditionsOpen(false)}
                aria-label="Tutup daftar edisi"
                className="cursor-pointer w-11 h-11 rounded-full bg-white border-2 border-[#FFD1E3] flex items-center justify-center text-[#8E2949] hover:bg-[#FFEBF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-colors shrink-0"
              >
                <X aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {editions.map((ed, idx) => {
                const isReady = ed.max_stock > 0;
                return (
                  <Link
                    key={ed.id}
                    href={`/order/${ed.slug}`}
                    style={{ animationDelay: `${Math.min(idx, 8) * 45}ms` }}
                    className="animate-peekaboox-stagger group bg-white rounded-3xl border-[3px] border-white ring-2 ring-[#FFD1E3] hover:ring-[#FF85A2] overflow-hidden flex flex-col justify-between transition-all duration-300 ease-silky shadow-soft-pink hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FF85A2]"
                  >
                    <div className="relative aspect-[4/3] bg-[#FFF4EB] border-b border-[#FFE0EB] overflow-hidden">
                      {ed.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ed.image_url}
                          alt={ed.name}
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-700 ease-silky group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#FF85A2]">
                          <Gift aria-hidden="true" className="w-9 h-9" />
                          <span className="font-display text-xs text-[#8E2949]">
                            {storeName}
                          </span>
                        </div>
                      )}

                      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-white/95 border border-[#FFD1E3] text-[11px] font-bold tabular-nums text-[#8E2949]">
                          #{String(idx + 1).padStart(2, "0")}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full border border-white/90 text-[11px] font-bold shadow-2xs ${
                            isReady
                              ? "bg-[#FF9BB7] text-[#4A1527]"
                              : "bg-[#8E2949] text-white"
                          }`}
                        >
                          {isReady ? `Ready (${ed.max_stock})` : "Pre-Order"}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display text-base sm:text-lg font-semibold leading-snug text-[#6D213C]">
                          {ed.name}
                        </h3>
                        <p className="text-xs font-bold tabular-nums text-[#B83260] mt-0.5">
                          {formatRupiah(ed.selling_price)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center justify-center px-4 py-1.5 rounded-full text-xs font-bold shrink-0 transition-colors duration-300 ease-silky ${
                          comingSoon
                            ? "bg-[#F3E5EA] text-[#8E2949]/75 border border-[#E6B2C3]"
                            : "bg-[#8E2949] text-white group-hover:bg-[#FF85A2] group-hover:text-[#4A1527]"
                        }`}
                      >
                        {comingSoon ? "Segera Buka" : "Pilih"}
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
