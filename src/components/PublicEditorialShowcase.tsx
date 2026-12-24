"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Gift,
  Play,
  Sparkles,
  ChevronUp,
  ChevronDown,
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

const FRAME_THEMES = [
  {
    surfaceClass: "bg-[#FDF8F6]",
    ringClass: "border-[#18181B]/12",
  },
  {
    surfaceClass: "bg-[#FAF3E0]/95",
    ringClass: "border-[#18181B]/14",
  },
  {
    surfaceClass: "bg-[#FFF5F8]",
    ringClass: "border-[#FF85A2]/35",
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
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const total = editions.length;

  useEffect(() => {
    return () => {
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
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

  // Custom circular editorial cursor (Desktop only)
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
    if (Math.abs(e.deltaY) < 12) return;
    if (e.deltaY > 0) goNext();
    else goPrev();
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
    // Hanya swipe jari ke atas untuk putar kartu berikutnya; swipe ke bawah tetap pull-to-refresh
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
      className="pb-home-lock h-dvh w-full overflow-x-clip overflow-y-hidden flex flex-col justify-between bg-[#FDF8F6] text-[#18181B] selection:bg-[#FF85A2]/40 relative"
    >
      {/* HYBRID VIDEO TRAILER PRELOADER (Curtain Wipe Exit Ala John Choc) */}
      {!preloaderHidden && (
        <div
          aria-hidden={preloaderDone}
          style={{
            clipPath: preloaderDone ? "inset(0% 0% 100% 0%)" : "inset(0% 0% 0% 0%)",
            transition: "clip-path 550ms cubic-bezier(0.76, 0, 0.24, 1)",
          }}
          className={`pb-motion-reduce-safe fixed inset-0 z-50 bg-[#141414] overflow-hidden flex items-center justify-center ${
            preloaderDone ? "pointer-events-none" : ""
          }`}
        >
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

          <div aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[3px] bg-white/15 z-30">
            <div
              className="h-full bg-[#FF85A2] transition-[width] duration-150 ease-linear"
              style={{ width: `${videoProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Custom Editorial Circle Cursor (Desktop Hover) */}
      <div
        ref={cursorRef}
        aria-hidden="true"
        className={`hidden lg:flex fixed top-0 left-0 z-50 pointer-events-none h-[76px] w-[76px] rounded-full bg-[#18181B] text-[#FFB6C1] items-center justify-center font-mono text-[10px] uppercase tracking-[0.18em] shadow-soft-elevated transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          cursorLabel && !anyModalOpen && preloaderDone
            ? "opacity-100 scale-100"
            : cursorLabel && allEditionsOpen
              ? "opacity-100 scale-100"
              : "opacity-0 scale-0"
        }`}
      >
        {cursorLabel || "Lihat"}
      </div>

      {/* Wrapper Konten Utama */}
      <div
        className={`pb-motion-reduce-safe h-full w-full flex flex-col justify-between transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          preloaderDone ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
        }`}
      >
        {/* 1. Navbar Editorial Minimalis Ala John Choc (Hairline + Animated Underline) */}
        <header className="shrink-0 z-30 border-b border-[#18181B]/12 bg-[#FDF8F6]/90 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 md:py-2.5 flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/"
              className="order-1 flex items-center gap-2.5 group shrink-0"
              aria-label={storeName}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-text-only.png"
                alt={storeName}
                className="h-10 sm:h-11 md:h-12 w-auto object-contain group-hover:opacity-85 transition-opacity duration-300 ease-silky"
              />
            </Link>

            <nav className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-center pt-1 sm:pt-0 border-t sm:border-t-0 border-[#18181B]/8">
              <div className="flex items-center gap-6 sm:gap-8 text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.18em] text-[#18181B]/80">
                <button
                  type="button"
                  onClick={() => {
                    setCaraOrderOpen(false);
                    setActiveIndex(0);
                  }}
                  className="cursor-pointer group relative py-2 text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] rounded-sm transition-colors"
                >
                  <span>Katalog</span>
                  <span className="absolute inset-x-0 bottom-1 h-[1px] bg-[#FF85A2] scale-x-100 transition-transform duration-300 ease-silky" />
                </button>
                <Link
                  href="/cek-pesanan"
                  className="group relative py-2 hover:text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] rounded-sm transition-colors"
                >
                  <span>Cek Pesanan</span>
                  <span className="absolute inset-x-0 bottom-1 h-[1px] bg-[#FF85A2] scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-silky origin-left" />
                </Link>
                <button
                  type="button"
                  onClick={() => setCaraOrderOpen(true)}
                  className="cursor-pointer group relative py-2 hover:text-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] rounded-sm transition-colors"
                >
                  <span>Cara Order</span>
                  <span className="absolute inset-x-0 bottom-1 h-[1px] bg-[#FF85A2] scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-silky origin-left" />
                </button>
              </div>
            </nav>

            <a
              href={whatsappContactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="order-2 sm:order-3 inline-flex items-center justify-center px-5 py-2 sm:py-2.5 rounded-full bg-[#18181B] text-[#FDF8F6] hover:bg-[#FF85A2] hover:text-[#18181B] active:scale-[0.98] text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.16em] transition-all duration-300 ease-silky"
            >
              HUBUNGI KAMI
            </a>
          </div>
        </header>

        {/* 2. Hero Editorial Tipografi (Fraunces Serif + Monospace Subtitle) */}
        <section className="shrink-0 text-center px-4 pt-2.5 md:pt-4 pb-0.5 md:pb-1">
          <p className="font-serif italic text-xs sm:text-sm md:text-base text-[#18181B]/75">
            &ldquo;{BRAND_SLOGAN}&rdquo;
          </p>
          <h1 className="font-serif text-[1.9rem] sm:text-4xl md:text-5xl font-semibold tracking-tight leading-[0.98] text-[#18181B] mt-0.5">
            Koleksi Hampers
          </h1>
        </section>

        {/* 3. Stacked Card Deck (Konsep Asli PeekaBoox + 6 Stiker Mengintip + Frame Editorial) */}
        <main className="flex-1 min-h-0 w-full max-w-4xl mx-auto px-4 sm:px-6 flex flex-col items-center justify-center relative overflow-visible">
          {editions.length === 0 ? (
            <div className="w-full max-w-2xl bg-white/90 rounded-2xl border border-[#18181B]/12 p-10 text-center shadow-soft-elevated">
              <Gift className="w-10 h-10 text-[#FF85A2] mx-auto mb-3" />
              <p className="font-serif italic text-lg">
                Belum ada edisi hampers yang aktif saat ini.
              </p>
            </div>
          ) : (
            <div className="relative isolate mt-10 sm:mt-12 md:mt-14 w-full max-w-2xl h-[min(41dvh,325px)] sm:h-[min(44dvh,365px)] md:h-[min(48dvh,445px)] overflow-visible">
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
                const tiltDeg = depth === 0 ? 0 : (depth % 2 === 1 ? 0.55 : -0.5) * depth;

                let transformStyle = `translate3d(0, ${depth * 14}px, 0) scale(${1 - depth * 0.04}) rotate(${tiltDeg}deg)`;
                let opacityValue = circularOffset > 3 ? 0 : 1 - depth * 0.08;
                let zIndexValue = total - circularOffset;
                let transitionStyle =
                  "transform 700ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms cubic-bezier(0.22, 1, 0.36, 1)";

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
                    className="pb-motion-reduce-safe absolute inset-0 will-change-transform overflow-visible"
                  >
                    {/* Barisan 6 Stiker Die-Cut Mengintip di Tepi Atas Kartu (Layer Belakang z-0) */}
                    {showStickers && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute left-0 right-0 bottom-full -mb-3.5 sm:-mb-4 md:-mb-6 z-0 flex items-end justify-center gap-0.5 sm:gap-2 md:gap-4 px-2 overflow-visible"
                      >
                        {STICKER_CONFIG.map((sticker, sIdx) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={sticker.src}
                            src={sticker.src}
                            alt=""
                            loading="eager"
                            className={`w-11 sm:w-14 md:w-20 lg:w-24 h-auto object-contain bg-transparent select-none drop-shadow-[0_4px_8px_rgba(24,24,27,0.12)] ${sticker.className} ${
                              (idx + sIdx) % 2 === 0 ? "opacity-95" : "opacity-100"
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    {/* Kartu Utama dengan Frame & Hairline Polish Ala John Choc */}
                    <Link
                      href={`/order/${ed.slug}`}
                      onMouseEnter={() => isCurrent && setCursorLabel("Lihat")}
                      onMouseLeave={() => setCursorLabel(null)}
                      onMouseMove={handleMouseMove}
                      className={`relative z-10 group h-full flex flex-col lg:cursor-none rounded-2xl border ${theme.ringClass} ${theme.surfaceClass} shadow-soft-elevated overflow-hidden transition-all duration-500 ease-silky hover:-translate-y-1 hover:shadow-soft-pink`}
                    >
                      {/* Area Foto */}
                      <div className="relative flex-1 min-h-0 w-full overflow-hidden border-b border-[#18181B]/10 bg-[#FAF3E0]">
                        {ed.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ed.image_url}
                            alt={ed.name}
                            loading="eager"
                            className="w-full h-full object-cover transition-transform duration-700 ease-silky group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#FFEBF0] via-[#FAF3E0] to-[#FDF8F6] flex flex-col items-center justify-center gap-2 p-6 text-center">
                            <Gift className="w-9 h-9 text-[#18181B]/70" />
                            <span className="font-serif italic text-base text-[#18181B]/80">
                              {storeName} Curated Edition
                            </span>
                          </div>
                        )}

                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141414]/30 via-transparent to-[#141414]/15"
                        />

                        {/* Baris Badge Atas: Kode + Status (Ala ProductCard John Choc) */}
                        <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FDF8F6]/92 border border-[#18181B]/15 backdrop-blur-sm font-mono tabular-nums text-[10px] tracking-[0.14em] text-[#18181B]">
                              #{String(idx + 1).padStart(2, "0")}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] font-semibold shadow-2xs ${
                                isReady
                                  ? "bg-[#FF85A2] text-[#18181B]"
                                  : "bg-[#18181B] text-[#FFB6C1]"
                              }`}
                            >
                              {isReady ? `Tersedia (${ed.max_stock})` : "Pre-Order"}
                            </span>
                          </div>

                          {ed.video_url && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FDF8F6]/92 border border-[#18181B]/15 backdrop-blur-sm font-mono text-[10px] uppercase tracking-[0.12em] text-[#18181B]">
                              <Play className="w-2.5 h-2.5 fill-[#18181B]" /> Video
                            </span>
                          )}
                        </div>

                        {/* Indikator Urutan Bawah Kiri */}
                        <div className="absolute bottom-2.5 left-3 sm:left-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#18181B]/70 backdrop-blur-sm font-mono tabular-nums text-[10px] tracking-[0.18em] text-[#FFF5F8]">
                            {String(idx + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
                          </span>
                        </div>
                      </div>

                      {/* Footer Kartu Editorial */}
                      <div className="shrink-0 px-4 py-3 sm:px-5 sm:py-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2.5 flex-wrap">
                            <h2 className="font-serif italic text-lg sm:text-2xl font-semibold tracking-tight leading-tight text-[#18181B] transition-transform duration-500 ease-silky group-hover:translate-x-1">
                              {ed.name}
                            </h2>
                            <span className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#D81B60]">
                              {formatRupiah(ed.selling_price)}
                            </span>
                          </div>
                          <p className="text-[11px] sm:text-xs text-[#18181B]/75 line-clamp-1 mt-0.5">
                            {ed.description || ed.item_names.join(" • ")}
                          </p>
                        </div>

                        <span className="inline-flex items-center justify-center px-4 py-2 rounded-full bg-[#18181B] text-[#FDF8F6] group-hover:bg-[#FF85A2] group-hover:text-[#18181B] font-mono text-[10.5px] sm:text-[11px] uppercase tracking-[0.16em] shrink-0 transition-colors duration-300 ease-silky">
                          PESAN
                        </span>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {/* 4. Kontrol Deck + Tombol Aksi Bawah (Bersih & Minimalis) */}
        <footer className="shrink-0 mt-4 md:mt-5 px-4 sm:px-6 pb-4 sm:pb-5 pt-1 flex flex-col items-center gap-2.5 z-20">
          {total > 1 && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Produk sebelumnya"
                className="cursor-pointer w-11 h-11 rounded-full border border-[#18181B]/15 bg-white/85 backdrop-blur-sm flex items-center justify-center text-[#18181B] hover:bg-[#18181B] hover:text-[#FFF5F8] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-300 ease-silky"
              >
                <ChevronUp aria-hidden="true" className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-0.5 px-2 py-0.5 rounded-full border border-[#18181B]/12 bg-white/85 backdrop-blur-sm">
                {editions.map((ed, idx) => (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Pilih ${ed.name}`}
                    aria-current={idx === activeIndex ? "true" : undefined}
                    className="cursor-pointer min-w-[28px] min-h-[28px] flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2]"
                  >
                    <span
                      className={`h-1.5 rounded-full transition-all duration-500 ease-silky ${
                        idx === activeIndex
                          ? "w-6 bg-[#18181B]"
                          : "w-1.5 bg-[#FF85A2]/75 hover:bg-[#FF85A2]"
                      }`}
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={goNext}
                aria-label="Produk berikutnya"
                className="cursor-pointer w-11 h-11 rounded-full border border-[#18181B]/15 bg-white/85 backdrop-blur-sm flex items-center justify-center text-[#18181B] hover:bg-[#18181B] hover:text-[#FFF5F8] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-300 ease-silky"
              >
                <ChevronDown aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {editions.length > 0 && (
              <button
                type="button"
                onClick={() => setAllEditionsOpen(true)}
                className="cursor-pointer min-h-[44px] inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full border border-[#18181B]/20 bg-white/85 hover:bg-[#FFEBF0] hover:border-[#FF85A2] text-[#18181B] text-[11px] font-mono uppercase tracking-[0.14em] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-300 ease-silky"
              >
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#FF85A2]" />
                <span>Lihat Semua Edisi ({editions.length})</span>
              </button>
            )}

            <a
              href={whatsappBulkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center justify-center px-4 sm:px-5 py-2.5 rounded-full border border-[#18181B]/15 bg-[#FAF3E0]/90 text-[#18181B] hover:bg-[#18181B] hover:text-[#FFF5F8] text-[11px] font-mono uppercase tracking-[0.12em] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-300 ease-silky"
            >
              Order Kantor / Event (&gt;10 Box)
            </a>
          </div>
        </footer>
      </div>

      {/* Rotating Circular SVG Badge di Pojok Kanan Bawah (Desktop md+) */}
      <Link
        href="/cek-pesanan"
        aria-label="PeekaBoox — Gifts that keep on giving"
        className={`group hidden md:flex fixed bottom-5 right-6 z-30 w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-[#FDF8F6]/90 backdrop-blur-md border border-[#18181B]/15 shadow-soft-pink items-center justify-center hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-700 ease-silky ${
          preloaderDone ? "opacity-100 scale-100" : "opacity-0 scale-90"
        }`}
      >
        <svg
          viewBox="0 0 120 120"
          aria-hidden="true"
          className="animate-peekaboox-spin w-full h-full p-1"
        >
          <defs>
            <path
              id="peekabooxBadgePath"
              d="M 60, 60 m -41, 0 a 41,41 0 1,1 82,0 a 41,41 0 1,1 -82,0"
            />
          </defs>
          <text
            fill="#18181B"
            fontSize="8.4"
            fontWeight="700"
            letterSpacing="1.2"
            textLength="250"
            lengthAdjust="spacing"
            className="uppercase font-mono"
          >
            <textPath href="#peekabooxBadgePath" startOffset="0%">
              PEEKABOOX • GIFTS THAT KEEP ON GIVING •
            </textPath>
          </text>
        </svg>
        <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="w-7 h-7 rounded-full bg-[#FF85A2] border border-[#18181B]/15 text-[#18181B] flex items-center justify-center">
            <Gift className="w-3.5 h-3.5" />
          </span>
        </span>
      </Link>

      {/* Modal Cara Order (Hairline Editorial) */}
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
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#18181B]/75 flex items-center gap-1.5">
                  <Sparkles aria-hidden="true" className="w-3.5 h-3.5 text-[#FF85A2]" />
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
                className="cursor-pointer w-11 h-11 rounded-full border border-[#18181B]/20 flex items-center justify-center hover:bg-[#18181B] hover:text-[#FFF5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-colors"
              >
                <X aria-hidden="true" className="w-4 h-4" />
              </button>
            </div>

            <div className="pb-rule" />

            <div className="divide-y divide-[#18181B]/12 text-xs sm:text-sm">
              <div className="py-3 flex gap-4">
                <span className="font-mono text-xs text-[#FF85A2] font-bold pt-0.5">01</span>
                <div>
                  <p className="font-semibold text-[#18181B]">Pilih Edisi di Deck</p>
                  <p className="text-zinc-600 mt-0.5 leading-relaxed">
                    Scroll atau swipe untuk menelusuri seluruh koleksi, lalu klik kartu untuk detail
                    &amp; video unboxing.
                  </p>
                </div>
              </div>
              <div className="py-3 flex gap-4">
                <span className="font-mono text-xs text-[#FF85A2] font-bold pt-0.5">02</span>
                <div>
                  <p className="font-semibold text-[#18181B]">Isi Detail &amp; Wish Card</p>
                  <p className="text-zinc-600 mt-0.5 leading-relaxed">
                    Lengkapi pengirim, penerima, ucapan personal, serta opsi kardus pelapis luar
                    jika kirim luar kota.
                  </p>
                </div>
              </div>
              <div className="py-3 flex gap-4">
                <span className="font-mono text-xs text-[#FF85A2] font-bold pt-0.5">03</span>
                <div>
                  <p className="font-semibold text-[#18181B]">Konfirmasi &amp; Lacak Real-Time</p>
                  <p className="text-zinc-600 mt-0.5 leading-relaxed">
                    Pesanan tersimpan &amp; siap dikonfirmasi ke WhatsApp Admin resmi {storeName}.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#18181B]/12 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-zinc-600 font-serif italic">
                Butuh hampers untuk acara atau perusahaan?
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

      {/* Modal Quick Grid: Semua Edisi (ProductCard Ala John Choc aspect-[4/5]) */}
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
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#18181B]/75">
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
                className="cursor-pointer w-11 h-11 rounded-full border border-[#18181B]/20 flex items-center justify-center hover:bg-[#18181B] hover:text-[#FFF5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-colors shrink-0"
              >
                <X aria-hidden="true" className="w-4 h-4" />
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
                    <div className="relative aspect-[4/5] border border-[#18181B]/15 bg-[#FFEBF0]/45 overflow-hidden rounded-[6px]">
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
                          <Gift className="w-9 h-9" />
                          <span className="font-serif italic text-xs text-[#18181B]/60">
                            {storeName}
                          </span>
                        </div>
                      )}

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

                    <div className="pt-3 pb-3.5 border-b border-[#18181B]/15 flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#18181B]/75">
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
