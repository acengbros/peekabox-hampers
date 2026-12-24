"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Gift,
  Play,
  Sparkles,
  ArrowUp,
  ArrowDown,
  X,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatRupiah } from "@/lib/bom";
import { BRAND_SLOGAN } from "@/lib/brand";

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

const INTRO_SESSION_KEY = "peekaboox_intro_seen";

const STUDIO_CLOCK_TICKS = Array.from({ length: 60 }, (_, idx) => {
  const angle = (idx * 6 * Math.PI) / 180;
  const isMajor = idx % 5 === 0;
  const rOuter = 44;
  const rInner = isMajor ? 38.5 : 41.5;
  return {
    idx,
    isMajor,
    x1: 50 + rInner * Math.sin(angle),
    y1: 50 - rInner * Math.cos(angle),
    x2: 50 + rOuter * Math.sin(angle),
    y2: 50 - rOuter * Math.cos(angle),
  };
});

function StudioClock({ compact = false }: { compact?: boolean }) {
  const [wibClock, setWibClock] = useState<{
    hours: number;
    minutes: number;
    seconds: number;
    label: string;
  } | null>(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).formatToParts(now);

      const h = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
      const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
      const s = Number(parts.find((p) => p.type === "second")?.value ?? 0);
      setWibClock({
        hours: h,
        minutes: m,
        seconds: s,
        label: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} WIB`,
      });
    };

    const raf = requestAnimationFrame(updateClock);
    const timer = setInterval(updateClock, 1000);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, []);

  const hourDeg = wibClock ? (wibClock.hours % 12) * 30 + wibClock.minutes * 0.5 : 300;
  const minuteDeg = wibClock ? wibClock.minutes * 6 + wibClock.seconds * 0.1 : 60;
  const secondDeg = wibClock ? wibClock.seconds * 6 : 0;

  return (
    <div className={`flex flex-col items-center ${compact ? "gap-1" : "gap-2.5"}`}>
      <div
        className={`relative rounded-full border border-[#18181B]/15 bg-white/70 shadow-xs flex items-center justify-center ${
          compact ? "w-14 h-14" : "w-28 h-28 lg:w-32 lg:h-32"
        }`}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {STUDIO_CLOCK_TICKS.map((t) => (
            <line
              key={t.idx}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke="#18181B"
              strokeOpacity={t.isMajor ? 0.55 : 0.2}
              strokeWidth={t.isMajor ? 1.4 : 0.8}
              strokeLinecap="round"
            />
          ))}

          {/* Jarum Jam */}
          <line
            x1="50"
            y1="50"
            x2="50"
            y2="29"
            stroke="#18181B"
            strokeWidth="2.4"
            strokeLinecap="round"
            transform={`rotate(${hourDeg} 50 50)`}
          />

          {/* Jarum Menit */}
          <line
            x1="50"
            y1="50"
            x2="50"
            y2="20"
            stroke="#18181B"
            strokeWidth="1.6"
            strokeLinecap="round"
            transform={`rotate(${minuteDeg} 50 50)`}
          />

          {/* Jarum Detik (Pastel Pink Accent) */}
          <line
            x1="50"
            y1="56"
            x2="50"
            y2="16"
            stroke="#FF85A2"
            strokeWidth="1.2"
            strokeLinecap="round"
            transform={`rotate(${secondDeg} 50 50)`}
          />

          <circle cx="50" cy="50" r="5" fill="#FFF5F8" stroke="#18181B" strokeWidth="1.5" />
          <circle cx="50" cy="50" r="2.1" fill="#FF85A2" />
        </svg>
      </div>

      {!compact && (
        <div className="text-center space-y-0.5">
          <p className="font-mono tabular-nums text-[11px] tracking-[0.22em] text-[#18181B]/80">
            {wibClock ? wibClock.label : "--:-- WIB"}
          </p>
          <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#18181B]/50">
            Handcrafted Daily
          </p>
        </div>
      )}
    </div>
  );
}

export default function PublicEditorialShowcase({
  storeName,
  editions,
  whatsappContactUrl,
  whatsappBulkUrl,
}: Props) {
  const router = useRouter();
  const [activeIndex, setActiveIndex] = useState(0);
  const [transitionDir, setTransitionDir] = useState<1 | -1>(1);
  const [leavingIndex, setLeavingIndex] = useState<number | null>(null);

  const [caraOrderOpen, setCaraOrderOpen] = useState(false);
  const [allEditionsOpen, setAllEditionsOpen] = useState(false);
  const [cursorLabel, setCursorLabel] = useState<string | null>(null);

  // Hybrid Video Trailer Preloader state (1x per session)
  const [videoProgress, setVideoProgress] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [preloaderHidden, setPreloaderHidden] = useState(false);

  const cursorRef = useRef<HTMLDivElement>(null);
  const trailerVideoRef = useRef<HTMLVideoElement>(null);
  const introClosedRef = useRef(false);
  const hideIntroTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const targetPos = useRef({ x: -200, y: -200 });
  const currentPos = useRef({ x: -200, y: -200 });
  const lastStepAt = useRef(0);
  const touchStartY = useRef<number | null>(null);
  const slideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const total = editions.length;
  const activeEdition = total > 0 ? editions[activeIndex % total] : null;

  useEffect(() => {
    return () => {
      if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
      if (hideIntroTimerRef.current) clearTimeout(hideIntroTimerRef.current);
    };
  }, []);

  const closeIntro = useCallback(() => {
    if (introClosedRef.current) return;
    introClosedRef.current = true;
    if (typeof window !== "undefined") {
      sessionStorage.setItem(INTRO_SESSION_KEY, "1");
    }
    setVideoProgress(100);
    setPreloaderDone(true);
    if (hideIntroTimerRef.current) clearTimeout(hideIntroTimerRef.current);
    hideIntroTimerRef.current = setTimeout(() => {
      setPreloaderHidden(true);
    }, 560);
  }, []);

  const stepToIndex = useCallback(
    (nextIdx: number, dir: 1 | -1) => {
      if (total <= 1) return;
      const now = Date.now();
      if (now - lastStepAt.current < 480) return;
      lastStepAt.current = now;

      if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
      setTransitionDir(dir);
      setActiveIndex((prev) => {
        if (prev === nextIdx) return prev;
        setLeavingIndex(prev);
        slideTimerRef.current = setTimeout(() => {
          setLeavingIndex(null);
        }, 720);
        return nextIdx;
      });
    },
    [total]
  );

  const goNext = useCallback(() => {
    if (total <= 1) return;
    const nextIdx = (activeIndex + 1) % total;
    stepToIndex(nextIdx, 1);
  }, [activeIndex, stepToIndex, total]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    const prevIdx = (activeIndex - 1 + total) % total;
    stepToIndex(prevIdx, -1);
  }, [activeIndex, stepToIndex, total]);

  // Preloader 1x per sesi
  useEffect(() => {
    const alreadySeen =
      typeof window !== "undefined" && sessionStorage.getItem(INTRO_SESSION_KEY) === "1";

    if (!alreadySeen) return;

    const rafId = requestAnimationFrame(() => {
      introClosedRef.current = true;
      setVideoProgress(100);
      setPreloaderDone(true);
      setPreloaderHidden(true);
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Custom editorial circle cursor (Desktop only)
  useEffect(() => {
    let rafId = 0;
    const animate = () => {
      currentPos.current.x += (targetPos.current.x - currentPos.current.x) * 0.22;
      currentPos.current.y += (targetPos.current.y - currentPos.current.y) * 0.22;
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${currentPos.current.x - 38}px, ${currentPos.current.y - 38}px, 0)`;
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
    if (Math.abs(e.deltaY) < 14) return;
    if (e.deltaY > 0) goNext();
    else goPrev();
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartY.current = e.touches[0]?.clientY ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (!preloaderDone || anyModalOpen || touchStartY.current === null || total <= 1) return;
    const endY = e.changedTouches[0]?.clientY ?? touchStartY.current;
    const diff = touchStartY.current - endY;
    touchStartY.current = null;
    // Swipe jari ke atas untuk lanjut produk berikutnya; swipe ke bawah dibiarkan alami untuk pull-to-refresh
    if (diff > 30) goNext();
  }

  function handleMouseMove(e: React.MouseEvent) {
    targetPos.current.x = e.clientX;
    targetPos.current.y = e.clientY;
  }

  function handleTrailerTimeUpdate(e: React.SyntheticEvent<HTMLVideoElement>) {
    const el = e.currentTarget;
    if (el.duration && Number.isFinite(el.duration) && el.duration > 0) {
      setVideoProgress(Math.min(100, (el.currentTime / el.duration) * 100));
    }
  }

  function toggleTrailerMute() {
    setIsMuted((prev) => {
      const next = !prev;
      if (trailerVideoRef.current) {
        trailerVideoRef.current.muted = next;
      }
      return next;
    });
  }

  return (
    <div
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="pb-home-lock flex h-[100dvh] w-full flex-col gap-2 bg-[#EADCE2] p-2 md:flex-row text-[#18181B] selection:bg-[#FF85A2]/40 relative overflow-hidden"
    >
      {/* HYBRID VIDEO TRAILER PRELOADER (John Choc Curtain Wipe Exit) */}
      {!preloaderHidden && (
        <div
          aria-hidden={preloaderDone}
          style={{
            clipPath: preloaderDone ? "inset(0% 0% 100% 0%)" : "inset(0% 0% 0% 0%)",
            transition: "clip-path 550ms cubic-bezier(0.76, 0, 0.24, 1)",
          }}
          className={`fixed inset-0 z-50 bg-[#141414] overflow-hidden flex items-center justify-center ${
            preloaderDone ? "pointer-events-none" : ""
          }`}
        >
          {/* Ambient blurred background di HP */}
          <video
            src="/brand/trailer.mp4"
            autoPlay
            muted
            loop
            playsInline
            aria-hidden="true"
            className="md:hidden pointer-events-none absolute inset-0 w-full h-full object-cover scale-110 opacity-40 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="md:hidden pointer-events-none absolute inset-0 bg-[#141414]/60 backdrop-blur-2xl"
          />

          <video
            ref={trailerVideoRef}
            src="/brand/trailer.mp4"
            autoPlay
            muted={isMuted}
            playsInline
            preload="auto"
            onTimeUpdate={handleTrailerTimeUpdate}
            onEnded={closeIntro}
            onError={closeIntro}
            className="relative z-10 w-full h-full object-contain md:object-cover"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#141414]/80 via-[#141414]/30 to-transparent z-10"
          />

          <button
            type="button"
            onClick={toggleTrailerMute}
            aria-label={isMuted ? "Aktifkan suara trailer" : "Matikan suara trailer"}
            className="cursor-pointer absolute bottom-6 left-4 sm:bottom-8 sm:left-6 z-20 inline-flex items-center gap-2 px-3.5 py-2 rounded-full glass-dark text-[#FFF5F8] hover:bg-white/15 active:scale-95 text-[11px] font-mono uppercase tracking-[0.14em] transition-all duration-200 ease-silky"
          >
            {isMuted ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-[#FF85A2]" />
                <span>Unmute</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#FF85A2]" />
                <span>Mute</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={closeIntro}
            className="cursor-pointer absolute bottom-6 right-4 sm:bottom-8 sm:right-6 z-20 inline-flex items-center gap-1.5 px-4 py-2 rounded-full glass-dark text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#18181B] active:scale-95 text-[11px] font-mono uppercase tracking-[0.16em] transition-all duration-200 ease-silky"
          >
            Lewati Intro ↗
          </button>

          <div
            aria-hidden="true"
            className="absolute bottom-0 inset-x-0 h-[3px] bg-white/15 z-30"
          >
            <div
              className="h-full bg-[#FF85A2] transition-[width] duration-150 ease-linear"
              style={{ width: `${videoProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Custom Editorial Circle Cursor (Desktop) */}
      <div
        ref={cursorRef}
        aria-hidden="true"
        className={`hidden lg:flex fixed top-0 left-0 z-50 pointer-events-none h-[76px] w-[76px] rounded-full bg-[#18181B] text-[#FFB6C1] items-center justify-center font-mono text-[10px] uppercase tracking-[0.18em] shadow-soft-elevated transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          cursorLabel && preloaderDone ? "opacity-100 scale-100" : "opacity-0 scale-0"
        }`}
      >
        {cursorLabel || "Lihat"}
      </div>

      {/* ================================================================= */}
      {/* PANEL KIRI (42% Desktop / 30% Mobile): BRAND, CLOCK & CTA STUDIO */}
      {/* ================================================================= */}
      <aside className="relative flex h-[30%] md:h-full md:w-[42%] flex-col justify-between rounded-[8px] bg-[#FDF8F6] px-4 py-3 sm:px-6 sm:py-5 md:p-7 lg:p-9 overflow-hidden">
        {/* Top Row: Lokasi & Quick Track */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <span className="font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.22em] text-[#18181B]/65">
            INDONESIA • CURATED HAMPERS
          </span>

          <Link
            href="/cek-pesanan"
            className="font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.18em] text-[#18181B]/80 hover:text-[#18181B] underline underline-offset-4 decoration-[#FF85A2] transition-colors"
          >
            Lacak Paket
          </Link>
        </div>

        {/* Center Desktop: Studio Analog Clock */}
        <div className="hidden md:flex flex-1 items-center justify-center">
          <StudioClock />
        </div>

        {/* Mobile Middle Compact Clock + Edition Title Preview */}
        <div className="flex md:hidden items-center justify-between gap-3 my-auto">
          <div className="min-w-0">
            <Link href="/" className="inline-block" aria-label={storeName}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-text-only.png"
                alt={storeName}
                className="h-8 sm:h-9 w-auto object-contain"
              />
            </Link>
            <p className="font-serif italic text-[11px] text-[#18181B]/70 truncate mt-0.5">
              {BRAND_SLOGAN}
            </p>
          </div>
          <StudioClock compact />
        </div>

        {/* Bottom Anchor */}
        <div className="shrink-0 space-y-2.5 md:space-y-4">
          <div className="hidden md:block space-y-1.5">
            <Link href="/" className="inline-block group" aria-label={storeName}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-text-only.png"
                alt={storeName}
                className="h-11 lg:h-12 w-auto object-contain group-hover:opacity-85 transition-opacity duration-300"
              />
            </Link>
            <p className="font-serif italic text-sm lg:text-base text-[#18181B]/75">
              &ldquo;{BRAND_SLOGAN}&rdquo;
            </p>
          </div>

          <div className="pb-rule" />

          {/* 1 Baris Nowrap Action Buttons (Ala John Choc) */}
          <div className="flex items-center justify-between gap-2.5 whitespace-nowrap">
            <button
              type="button"
              onClick={() => setAllEditionsOpen(true)}
              disabled={editions.length === 0}
              className="cursor-pointer inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-full border border-[#18181B]/25 bg-transparent hover:bg-[#FFEBF0] hover:border-[#FF85A2] text-[11px] sm:text-xs font-medium tracking-wide text-[#18181B] transition-all duration-300 ease-silky disabled:opacity-40"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF85A2]" />
              <span>Semua Edisi ({editions.length})</span>
            </button>

            {activeEdition ? (
              <Link
                href={`/order/${activeEdition.slug}`}
                className="inline-flex items-center justify-center px-5 sm:px-6 py-2 sm:py-2.5 rounded-full bg-[#18181B] text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#18181B] active:scale-[0.98] text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] transition-all duration-300 ease-silky"
              >
                PESAN
              </Link>
            ) : (
              <a
                href={whatsappContactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center px-5 sm:px-6 py-2 sm:py-2.5 rounded-full bg-[#18181B] text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#18181B] text-[11px] sm:text-xs font-semibold uppercase tracking-[0.18em] transition-all duration-300 ease-silky"
              >
                HUBUNGI KAMI
              </a>
            )}
          </div>

          <div className="hidden md:flex items-center justify-between pt-0.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#18181B]/55">
            <button
              type="button"
              onClick={() => setCaraOrderOpen(true)}
              className="cursor-pointer hover:text-[#18181B] transition-colors"
            >
              Cara Order
            </button>
            <a
              href={whatsappBulkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#18181B] transition-colors"
            >
              Kantor / Event (&gt;10 Box) ↗
            </a>
          </div>
        </div>
      </aside>

      {/* ================================================================= */}
      {/* PANEL KANAN (58% Desktop / 70% Mobile): FULL-BLEED SLIDE SHOWCASE */}
      {/* ================================================================= */}
      <main
        onMouseMove={handleMouseMove}
        onMouseEnter={() => activeEdition && setCursorLabel("Lihat")}
        onMouseLeave={() => setCursorLabel(null)}
        className="relative h-[70%] md:h-full md:w-[58%] rounded-[8px] bg-[#362D31] overflow-hidden select-none"
      >
        {/* Top Overlay Editorial Navbar (Mix-Blend Style) */}
        <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-4 sm:px-7 py-3.5 sm:py-5 bg-gradient-to-b from-[#141414]/55 to-transparent">
          <nav className="flex items-center gap-3.5 sm:gap-5 text-[9.5px] sm:text-[10.5px] md:text-[11px] font-semibold uppercase tracking-[0.15em] text-[#FFE8EF]">
            <button
              type="button"
              onClick={() => stepToIndex(0, -1)}
              className="cursor-pointer opacity-100 underline underline-offset-4 decoration-[#FF85A2] transition-opacity"
            >
              Katalog
            </button>
            <button
              type="button"
              onClick={() => setAllEditionsOpen(true)}
              className="cursor-pointer opacity-75 hover:opacity-100 transition-opacity"
            >
              Edisi
            </button>
            <Link
              href="/cek-pesanan"
              className="opacity-75 hover:opacity-100 transition-opacity"
            >
              Cek Pesanan
            </Link>
            <button
              type="button"
              onClick={() => setCaraOrderOpen(true)}
              className="cursor-pointer hidden sm:inline-block opacity-75 hover:opacity-100 transition-opacity"
            >
              Cara Order
            </button>
          </nav>

          <a
            href={whatsappContactUrl}
            target="_blank"
            rel="noopener noreferrer"
            onMouseEnter={() => setCursorLabel(null)}
            onMouseLeave={() => activeEdition && setCursorLabel("Lihat")}
            className="text-[9.5px] sm:text-[10.5px] md:text-[11px] font-semibold uppercase tracking-[0.15em] text-[#FFE8EF] opacity-85 hover:opacity-100 underline underline-offset-4 decoration-[#FF85A2]/70 transition-opacity shrink-0"
          >
            WhatsApp
          </a>
        </header>

        {editions.length === 0 ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center text-[#FFF5F8]">
            <Gift className="w-10 h-10 text-[#FF85A2] mb-3" />
            <p className="font-serif italic text-xl">Belum ada edisi hampers aktif</p>
            <p className="text-xs text-[#FFF5F8]/70 mt-1">
              Hubungi WhatsApp admin untuk pemesanan custom.
            </p>
          </div>
        ) : (
          <>
            {/* Lapisan Slide Foto Full-Bleed */}
            {editions.map((ed, idx) => {
              const isCurrent = idx === activeIndex;
              const isLeaving = idx === leavingIndex;
              const visible = isCurrent || isLeaving;

              let transform =
                transitionDir > 0
                  ? "translate3d(0, 100%, 0) scale(1.06)"
                  : "translate3d(0, -100%, 0) scale(1.06)";
              let zIndex = 1;
              let opacity = 0;

              if (isCurrent) {
                transform = "translate3d(0, 0, 0) scale(1)";
                zIndex = 10;
                opacity = 1;
              } else if (isLeaving) {
                transform =
                  transitionDir > 0
                    ? "translate3d(0, -18%, 0) scale(0.96)"
                    : "translate3d(0, 18%, 0) scale(0.96)";
                zIndex = 5;
                opacity = 1;
              }

              return (
                <div
                  key={ed.id}
                  onClick={() => isCurrent && router.push(`/order/${ed.slug}`)}
                  style={{
                    transform,
                    zIndex,
                    opacity,
                    transition: visible
                      ? "transform 760ms cubic-bezier(0.22, 1, 0.36, 1)"
                      : "none",
                    pointerEvents: isCurrent ? "auto" : "none",
                  }}
                  className="absolute inset-0 will-change-transform lg:cursor-none cursor-pointer"
                >
                  {ed.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ed.image_url}
                      alt={ed.name}
                      loading="eager"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#422833] via-[#2B1B22] to-[#18181B] flex items-center justify-center">
                      <Gift className="w-16 h-16 text-[#FF85A2]/45" />
                    </div>
                  )}

                  {/* Scrim Editorial Halus */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-b from-[#141414]/45 via-[#141414]/15 to-[#141414]/65"
                  />
                </div>
              );
            })}

            {/* Overlay Synced Tipografi (Ala John Choc HomeShowcase Layer 2) */}
            {activeEdition && (
              <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between px-4 sm:px-7 py-14 sm:py-16 md:py-20">
                <div />

                {/* Baris Tengah: Kiri Nomor | Tengah Nama Edisi | Kanan Harga */}
                <div className="flex items-center justify-between gap-3 sm:gap-6">
                  {/* Kiri Tengah: Nomor Urut */}
                  <div className="hidden sm:flex flex-col items-start gap-1 shrink-0 min-w-[54px]">
                    <span className="font-mono tabular-nums text-xs sm:text-sm tracking-[0.24em] text-[#FFE8EF]/90">
                      {String(activeIndex + 1).padStart(2, "0")}
                    </span>
                    <span className="w-5 h-[1px] bg-[#FF85A2]/80" />
                  </div>

                  {/* Tengah: Nama Edisi Serif Italic + Subjudul Singkat */}
                  <div className="text-center max-w-md mx-auto px-2">
                    <p className="font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.24em] text-[#FFB6C1] mb-1.5">
                      {activeEdition.max_stock > 0
                        ? `Tersedia • ${activeEdition.max_stock} Box`
                        : "Pre-Order Edition"}
                    </p>
                    <h1 className="font-serif italic font-semibold text-2xl sm:text-4xl lg:text-[2.75rem] text-[#FFF5F8] leading-[1.2] tracking-tight drop-shadow-sm">
                      {activeEdition.name}
                    </h1>
                    <p className="text-[11px] sm:text-xs text-[#FFF5F8]/80 mt-2 line-clamp-2 leading-relaxed">
                      {activeEdition.description || activeEdition.item_names.join(" • ")}
                    </p>
                  </div>

                  {/* Kanan Tengah: Harga Monospace + Badge Video */}
                  <div className="hidden sm:flex flex-col items-end gap-1.5 shrink-0 min-w-[92px]">
                    <span className="font-mono tabular-nums text-xs sm:text-sm font-medium tracking-[0.12em] text-[#FFE8EF]">
                      {formatRupiah(activeEdition.selling_price)}
                    </span>
                    {activeEdition.video_url && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 backdrop-blur-xs text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#FFB6C1]">
                        <Play className="w-2.5 h-2.5 fill-[#FFB6C1]" /> Video
                      </span>
                    )}
                  </div>
                </div>

                {/* Baris Bawah di dalam Panel Kanan */}
                <div className="pointer-events-auto flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono tabular-nums text-[11px] tracking-[0.2em] text-[#FFF5F8]/90">
                      {String(activeIndex + 1).padStart(2, "0")} /{" "}
                      {String(total).padStart(2, "0")}
                    </span>

                    <span
                      className={`px-2.5 py-0.5 rounded-full font-mono text-[9.5px] uppercase tracking-[0.14em] font-semibold ${
                        activeEdition.max_stock > 0
                          ? "bg-[#FF85A2] text-[#18181B]"
                          : "bg-[#FAF3E0] text-[#18181B]"
                      }`}
                    >
                      {activeEdition.max_stock > 0 ? "Tersedia" : "Pre-Order"}
                    </span>

                    <span className="sm:hidden font-mono tabular-nums text-[11px] text-[#FFE8EF] font-semibold">
                      {formatRupiah(activeEdition.selling_price)}
                    </span>
                  </div>

                  {/* Navigasi ↑ ↓ Ala John Choc */}
                  {total > 1 && (
                    <div
                      className="flex items-center gap-2"
                      onMouseEnter={() => setCursorLabel(null)}
                      onMouseLeave={() => setCursorLabel("Lihat")}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          goPrev();
                        }}
                        aria-label="Edisi sebelumnya"
                        className="cursor-pointer w-9 h-9 rounded-full border border-white/30 bg-[#141414]/40 backdrop-blur-sm text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#18181B] hover:border-[#FF85A2] flex items-center justify-center transition-all duration-300 ease-silky active:scale-95"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          goNext();
                        }}
                        aria-label="Edisi berikutnya"
                        className="cursor-pointer w-9 h-9 rounded-full border border-white/30 bg-[#141414]/40 backdrop-blur-sm text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#18181B] hover:border-[#FF85A2] flex items-center justify-center transition-all duration-300 ease-silky active:scale-95"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* ================================================================= */}
      {/* MODAL CARA ORDER (Hairline Retro-Modern Editorial)                */}
      {/* ================================================================= */}
      {caraOrderOpen && (
        <div
          onClick={() => setCaraOrderOpen(false)}
          className="fixed inset-0 z-50 bg-[#141414]/55 backdrop-blur-sm flex items-center justify-center p-4 animate-peekaboox-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-2xl bg-[#FDF8F6] border border-[#18181B]/15 shadow-soft-elevated p-6 sm:p-7 space-y-5 animate-peekaboox-modal"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#18181B]/60 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF85A2]" />
                  Panduan Pemesanan
                </p>
                <h2 className="font-serif italic text-2xl font-semibold text-[#18181B] mt-0.5">
                  Cara Order di {storeName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCaraOrderOpen(false)}
                aria-label="Tutup panduan"
                className="cursor-pointer w-9 h-9 rounded-full border border-[#18181B]/20 flex items-center justify-center hover:bg-[#18181B] hover:text-[#FFF5F8] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="pb-rule" />

            <div className="divide-y divide-[#18181B]/12 text-xs sm:text-sm">
              <div className="py-3 flex gap-4">
                <span className="font-mono text-xs text-[#FF85A2] font-bold pt-0.5">01</span>
                <div>
                  <p className="font-semibold text-[#18181B]">Pilih Edisi Koleksi</p>
                  <p className="text-zinc-600 mt-0.5 leading-relaxed">
                    Telusuri foto edisi dengan scroll atau panah, lalu klik foto atau tombol PESAN
                    untuk membuka video unboxing &amp; rincian isi paket.
                  </p>
                </div>
              </div>
              <div className="py-3 flex gap-4">
                <span className="font-mono text-xs text-[#FF85A2] font-bold pt-0.5">02</span>
                <div>
                  <p className="font-semibold text-[#18181B]">Personalisasi Wish Card</p>
                  <p className="text-zinc-600 mt-0.5 leading-relaxed">
                    Isi pengirim, penerima, ucapan personal (tersedia asisten penulisan), serta opsi
                    kardus pelapis luar bila kirim luar kota.
                  </p>
                </div>
              </div>
              <div className="py-3 flex gap-4">
                <span className="font-mono text-xs text-[#FF85A2] font-bold pt-0.5">03</span>
                <div>
                  <p className="font-semibold text-[#18181B]">Konfirmasi &amp; Lacak Real-Time</p>
                  <p className="text-zinc-600 mt-0.5 leading-relaxed">
                    Lampirkan bukti transfer atau lanjut konfirmasi ke WhatsApp Admin, lalu pantau
                    progres packing lewat menu Lacak Paket.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#18181B]/12 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-zinc-600 font-serif italic">
                Butuh hampers untuk kantor atau event?
              </span>
              <a
                href={whatsappBulkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[#18181B] text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#18181B] text-[11px] font-mono uppercase tracking-[0.14em] transition-colors duration-300 shrink-0"
              >
                Order Kantor (&gt;10 Box) ↗
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL GRID: SEMUA EDISI (ProductCard Ala John Choc aspect-[4/5])  */}
      {/* ================================================================= */}
      {allEditionsOpen && (
        <div
          onClick={() => setAllEditionsOpen(false)}
          onWheel={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
          className="fixed inset-0 z-50 bg-[#141414]/55 backdrop-blur-sm flex items-center justify-center p-4 animate-peekaboox-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-4xl w-full max-h-[88dvh] overflow-y-auto rounded-2xl bg-[#FDF8F6] border border-[#18181B]/15 shadow-soft-elevated p-5 sm:p-8 space-y-6 animate-peekaboox-modal"
          >
            <div className="flex items-center justify-between gap-3 sticky top-0 bg-[#FDF8F6]/95 backdrop-blur-md pb-4 border-b border-[#18181B]/12 z-10">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#18181B]/60">
                  Katalog Lengkap • {storeName}
                </p>
                <h2 className="font-serif italic text-2xl sm:text-3xl font-semibold text-[#18181B] mt-0.5">
                  Semua Edisi Hampers ({editions.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAllEditionsOpen(false)}
                aria-label="Tutup daftar edisi"
                className="cursor-pointer w-9 h-9 rounded-full border border-[#18181B]/20 flex items-center justify-center hover:bg-[#18181B] hover:text-[#FFF5F8] transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {editions.map((ed, idx) => {
                const isReady = ed.max_stock > 0;
                return (
                  <Link
                    key={ed.id}
                    href={`/order/${ed.slug}`}
                    onMouseMove={handleMouseMove}
                    onMouseEnter={() => setCursorLabel("Lihat")}
                    onMouseLeave={() => setCursorLabel(null)}
                    className="group block lg:cursor-none"
                  >
                    {/* Bingkai Foto Aspect-[4/5] Ala John Choc ProductCard */}
                    <div className="relative aspect-[4/5] border border-[#18181B]/15 bg-[#FFEBF0]/45 overflow-hidden rounded-[6px]">
                      {ed.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ed.image_url}
                          alt={ed.name}
                          className="w-full h-full object-cover transition-transform duration-700 ease-silky group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#FF85A2]">
                          <Gift className="w-9 h-9" />
                          <span className="font-serif italic text-xs text-[#18181B]/60">
                            {storeName}
                          </span>
                        </div>
                      )}

                      {/* Sudut Kiri Atas: Badge Kode & Status */}
                      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-[#FDF8F6]/92 border border-[#18181B]/15 backdrop-blur-xs font-mono text-[10px] tracking-[0.14em] text-[#18181B]">
                          #{String(idx + 1).padStart(2, "0")}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] font-semibold ${
                            isReady
                              ? "bg-[#FF85A2] text-[#18181B]"
                              : "bg-[#18181B] text-[#FFB6C1]"
                          }`}
                        >
                          {isReady ? "Tersedia" : "Pre-Order"}
                        </span>
                      </div>
                    </div>

                    {/* Footer Kartu dengan Hairline Bawah */}
                    <div className="pt-3 pb-3.5 border-b border-[#18181B]/15 flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#18181B]/55">
                          {isReady ? `Ready ${ed.max_stock} Box` : "Made to Order"}
                        </p>
                        <h3 className="font-serif italic text-xl font-medium text-[#18181B] truncate mt-0.5 transition-transform duration-500 ease-silky group-hover:translate-x-1.5">
                          {ed.name}
                        </h3>
                      </div>
                      <span className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#D81B60] shrink-0">
                        {formatRupiah(ed.selling_price)}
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
