"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Gift,
  Heart,
  Play,
  Sparkles,
  ChevronLeft,
  ChevronRight,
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

function computeCoverflowSlot(rel: number) {
  const absRel = Math.abs(rel);
  const sign = rel === 0 ? 0 : rel > 0 ? 1 : -1;

  // Jarak horizontal cukup lega agar kartu kiri-tengah-kanan terlihat jelas seperti carousel nyata
  const xPct =
    absRel <= 1 ? rel * 88 : sign * (88 + (absRel - 1) * 58);

  // Kartu kiri-kanan mengecil dan sedikit turun agar posisi tengah menonjol
  const scale = Math.max(0.6, 1 - Math.min(absRel, 2.2) * 0.2);
  const yPx = Math.min(absRel, 2) * 12;
  const rotZ = Math.max(-5, Math.min(5, rel * 3));
  const rotY = Math.max(-16, Math.min(16, -rel * 12));

  // Opacity: tengah 1.0, kiri/kanan 0.56, lapisan ±2 memudar mulus ke 0 sebelum wrap-around
  const opacity =
    absRel <= 1
      ? 1 - absRel * 0.44
      : Math.max(0, 0.56 - (absRel - 1) * 0.56);

  const zIndex = Math.max(1, Math.round(40 - absRel * 15));

  return { xPct, yPx, scale, rotZ, rotY, opacity, zIndex };
}

export default function PublicEditorialShowcase({
  storeName,
  editions,
  whatsappContactUrl,
  whatsappBulkUrl,
}: Props) {
  const [activeVirtualIdx, setActiveVirtualIdx] = useState(0);
  const [caraOrderOpen, setCaraOrderOpen] = useState(false);
  const [allEditionsOpen, setAllEditionsOpen] = useState(false);
  const [hoveredCenter, setHoveredCenter] = useState(false);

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

  // Continuous 60fps Ease-In-Out Coverflow Carousel Refs
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const targetFloatRef = useRef(0);
  const currentFloatRef = useRef(0);
  const velocityRef = useRef(0);
  const tweenRef = useRef<{
    from: number;
    to: number;
    m0: number;
    usePureCubicInOut: boolean;
    startTime: number | null;
    durationSec: number;
  } | null>(null);
  const activeVirtualRef = useRef(0);
  const isDraggingRef = useRef(false);
  const wheelAccumRef = useRef(0);
  const wheelLastAtRef = useRef(0);
  const wheelCooldownUntilRef = useRef(0);
  const touchGestureRef = useRef<{
    startX: number;
    startY: number;
    startFloat: number;
    mode: "undecided" | "horizontal" | "vertical";
    verticalHandled: boolean;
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
  const activeIndex = total > 0 ? activeVirtualIdx % total : 0;

  useEffect(() => {
    return () => {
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
    }, 520);
  }, []);

  const applyCoverflowTransforms = useCallback(
    (c: number) => {
      if (vTotal === 0) return;

      if (vTotal === 1) {
        const el = cardRefs.current[0];
        if (el) {
          el.style.transform =
            "perspective(1200px) translate3d(0%, 0px, 0) scale(1) rotateY(0deg) rotateZ(0deg)";
          el.style.opacity = "1";
          el.style.zIndex = "40";
          el.style.pointerEvents = "auto";
        }
        return;
      }

      for (let idx = 0; idx < vTotal; idx++) {
        const el = cardRefs.current[idx];
        if (!el) continue;

        let rel = (((idx - c) % vTotal) + vTotal) % vTotal;
        if (rel > vTotal / 2) {
          rel -= vTotal;
        }

        const slot = computeCoverflowSlot(rel);
        el.style.transform = `perspective(1200px) translate3d(${slot.xPct.toFixed(3)}%, ${slot.yPx.toFixed(2)}px, 0) scale(${slot.scale.toFixed(4)}) rotateY(${slot.rotY.toFixed(2)}deg) rotateZ(${slot.rotZ.toFixed(3)}deg)`;
        el.style.opacity = slot.opacity.toFixed(3);
        el.style.zIndex = String(slot.zIndex);
        el.style.pointerEvents = slot.opacity > 0.12 ? "auto" : "none";
      }
    },
    [vTotal]
  );

  // Terapkan posisi awal sebelum paint pertama agar tidak ada flash maupun bentrok style React
  useLayoutEffect(() => {
    cardRefs.current.length = vTotal;
    applyCoverflowTransforms(currentFloatRef.current);
  }, [applyCoverflowTransforms, vTotal]);

  // Continuous 60-120fps Ease-In-Out tween + touch-drag loop
  useEffect(() => {
    if (vTotal === 0) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let lastTime: number | null = null;

    const tick = (now: number) => {
      const dt = lastTime === null ? 16 : Math.min(48, Math.max(4, now - lastTime));
      const dtSec = dt / 1000;
      lastTime = now;

      if (reduceMotion) {
        currentFloatRef.current = targetFloatRef.current;
        velocityRef.current = 0;
        tweenRef.current = null;
      } else if (isDraggingRef.current) {
        const prev = currentFloatRef.current;
        const next = prev + (targetFloatRef.current - prev) * 0.45;
        velocityRef.current = (next - prev) / dtSec;
        currentFloatRef.current = next;
      } else if (tweenRef.current) {
        const tw = tweenRef.current;
        if (tw.startTime === null) tw.startTime = now;
        const t = Math.min(1, Math.max(0, (now - tw.startTime) / (tw.durationSec * 1000)));

        if (tw.usePureCubicInOut) {
          // Kurva EaseInOutCubic murni: mulai pelan, meluncur lembut di tengah, mendarat pelan
          const ease =
            t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          const dEase =
            t < 0.5 ? 12 * t * t : 6 * Math.pow(-2 * t + 2, 2);
          currentFloatRef.current = tw.from + (tw.to - tw.from) * ease;
          velocityRef.current = ((tw.to - tw.from) * dEase) / tw.durationSec;
        } else {
          // Cubic Hermite Spline menjaga kecepatan saat scroll beruntun (swipe-swipe-swipe)
          const t2 = t * t;
          const t3 = t2 * t;
          const h00 = 2 * t3 - 3 * t2 + 1;
          const h10 = t3 - 2 * t2 + t;
          const h01 = -2 * t3 + 3 * t2;
          const dh00 = 6 * t2 - 6 * t;
          const dh10 = 3 * t2 - 4 * t + 1;
          const dh01 = -6 * t2 + 6 * t;

          currentFloatRef.current = h00 * tw.from + h10 * tw.m0 + h01 * tw.to;
          velocityRef.current =
            (dh00 * tw.from + dh10 * tw.m0 + dh01 * tw.to) / tw.durationSec;
        }

        if (t >= 1) {
          currentFloatRef.current = tw.to;
          velocityRef.current = 0;
          tweenRef.current = null;
        }
      }

      applyCoverflowTransforms(currentFloatRef.current);
      rafId = requestAnimationFrame(tick);
    };

    applyCoverflowTransforms(currentFloatRef.current);
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [applyCoverflowTransforms, vTotal]);

  const syncActiveFromTarget = useCallback(
    (nextTarget: number) => {
      if (vTotal === 0) return;
      const nextVirtual = ((Math.round(nextTarget) % vTotal) + vTotal) % vTotal;
      if (nextVirtual !== activeVirtualRef.current) {
        activeVirtualRef.current = nextVirtual;
        setActiveVirtualIdx(nextVirtual);
      }
    },
    [vTotal]
  );

  const animateToTarget = useCallback(
    (nextTarget: number) => {
      targetFloatRef.current = nextTarget;
      syncActiveFromTarget(nextTarget);

      const from = currentFloatRef.current;
      const diff = nextTarget - from;
      if (Math.abs(diff) < 0.001) {
        tweenRef.current = null;
        currentFloatRef.current = nextTarget;
        velocityRef.current = 0;
        return;
      }

      const dist = Math.abs(diff);
      const durationSec = Math.min(0.84, Math.max(0.65, 0.65 + (dist - 1) * 0.08));
      const v0 = velocityRef.current;
      const sameDir =
        tweenRef.current !== null && v0 !== 0 && Math.sign(v0) === Math.sign(diff);
      const usePureCubicInOut = !sameDir || Math.abs(v0) < 0.25;

      const rawM0 = sameDir ? v0 * durationSec : 0;
      const maxM0 = dist * 1.35;
      const m0 = Math.max(-maxM0, Math.min(maxM0, rawM0));

      tweenRef.current = {
        from,
        to: nextTarget,
        m0,
        usePureCubicInOut,
        startTime: null,
        durationSec,
      };
    },
    [syncActiveFromTarget]
  );

  const stepBy = useCallback(
    (delta: number) => {
      if (total <= 1) return;
      animateToTarget(Math.round(targetFloatRef.current) + delta);
    },
    [animateToTarget, total]
  );

  const goNext = useCallback(() => stepBy(1), [stepBy]);
  const goPrev = useCallback(() => stepBy(-1), [stepBy]);

  const jumpToIndex = useCallback(
    (targetIdx: number) => {
      if (total <= 1) return;
      const currMod = ((Math.round(targetFloatRef.current) % total) + total) % total;
      let delta = targetIdx - currMod;
      if (delta > total / 2) delta -= total;
      if (delta < -total / 2) delta += total;
      if (delta !== 0) stepBy(delta);
    },
    [stepBy, total]
  );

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
      startFloat: Math.round(targetFloatRef.current),
      mode: "undecided",
      verticalHandled: false,
    };
  }

  function handleTouchMove(e: React.TouchEvent) {
    const g = touchGestureRef.current;
    if (!preloaderDone || anyModalOpen || !g || total <= 1) return;
    const t = e.touches[0];
    if (!t) return;

    const dx = t.clientX - g.startX; // > 0 saat jari menggeser ke kanan
    const dy = g.startY - t.clientY; // > 0 saat jari menggeser ke atas

    if (g.mode === "undecided") {
      if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)) {
        g.mode = "horizontal";
        isDraggingRef.current = true;
        tweenRef.current = null;
      } else if (Math.abs(dy) > 12) {
        g.mode = "vertical";
      }
    }

    if (g.mode === "horizontal") {
      // Geser ke kanan (dx > 0): kiri -> tengah & tengah -> kanan (targetFloat berkurang)
      // Geser ke kiri (dx < 0): kanan -> tengah & tengah -> kiri (targetFloat bertambah)
      targetFloatRef.current = g.startFloat - dx / 220;
    } else if (g.mode === "vertical" && !g.verticalHandled && dy > 40) {
      g.verticalHandled = true;
      goNext();
    }
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const g = touchGestureRef.current;
    touchGestureRef.current = null;
    isDraggingRef.current = false;

    if (!preloaderDone || anyModalOpen || !g || total <= 1) return;
    const t = e.changedTouches[0];
    if (!t) return;

    if (g.mode === "horizontal") {
      const dx = t.clientX - g.startX;
      let stepDelta = 0;
      if (dx > 36) stepDelta = -1; // swipe ke kanan: kiri masuk tengah, tengah geser ke kanan
      else if (dx < -36) stepDelta = 1; // swipe ke kiri: kanan masuk tengah, tengah geser ke kiri
      else stepDelta = Math.round(targetFloatRef.current) - g.startFloat;

      targetFloatRef.current = g.startFloat + stepDelta;
      animateToTarget(targetFloatRef.current);
      return;
    }

    if (!g.verticalHandled) {
      const dy = g.startY - t.clientY;
      if (dy > 34) goNext();
    }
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

      {/* HYBRID VIDEO TRAILER PRELOADER */}
      {!preloaderHidden && (
        <div
          aria-hidden={preloaderDone}
          style={{
            clipPath: preloaderDone ? "inset(0% 0% 100% 0%)" : "inset(0% 0% 0% 0%)",
            transition: "clip-path 520ms cubic-bezier(0.76, 0, 0.24, 1)",
          }}
          className={`pb-motion-reduce-safe fixed inset-0 z-50 bg-[#3B1726] overflow-hidden flex items-center justify-center ${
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
            className="md:hidden pointer-events-none absolute inset-0 bg-[#3B1726]/60 backdrop-blur-2xl"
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
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#3B1726]/80 via-[#3B1726]/30 to-transparent z-10"
          />

          <button
            type="button"
            onClick={toggleTrailerMute}
            aria-label={isMuted ? "Aktifkan suara trailer" : "Matikan suara trailer"}
            className="cursor-pointer min-h-[40px] absolute bottom-6 left-4 sm:bottom-8 sm:left-6 z-20 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#4A1A2E]/85 border border-white/25 backdrop-blur-md text-[#FFF6F9] hover:bg-white/20 active:scale-95 text-xs font-semibold transition-all duration-200 ease-silky"
          >
            {isMuted ? (
              <>
                <VolumeX aria-hidden="true" className="w-3.5 h-3.5 text-[#FF9BB7]" />
                <span>Unmute</span>
              </>
            ) : (
              <>
                <Volume2 aria-hidden="true" className="w-3.5 h-3.5 text-[#FF9BB7]" />
                <span>Mute</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={closeIntro}
            className="cursor-pointer min-h-[40px] absolute bottom-6 right-4 sm:bottom-8 sm:right-6 z-20 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#4A1A2E]/85 border border-white/25 backdrop-blur-md text-[#FFF6F9] hover:bg-[#FF85A2] hover:text-[#4A1527] active:scale-95 text-xs font-bold transition-all duration-200 ease-silky shadow-soft-pink"
          >
            Lewati Intro
          </button>

          <div aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[3px] bg-white/15 z-30">
            <div
              className="h-full bg-[#FF85A2] transition-[width] duration-150 ease-linear"
              style={{ width: `${videoProgress}%` }}
            />
          </div>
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
        <span>Lihat Detail</span>
      </div>

      {/* Wrapper Konten Utama */}
      <div
        className={`pb-motion-reduce-safe relative z-10 h-full w-full flex flex-col justify-between transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          preloaderDone ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
        }`}
      >
        {/* 1. Navbar Melayang Kawaii-Minimal */}
        <header className="shrink-0 z-30">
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
        <section className="shrink-0 text-center px-4 pt-1 md:pt-2 pb-0.5 flex flex-col items-center">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/95 border-2 border-[#FFC2D4] text-[#8E2949] font-display font-medium text-[11px] sm:text-xs shadow-[0_3px_10px_-4px_rgba(255,133,162,0.45)]">
            <Heart aria-hidden="true" className="w-3 h-3 fill-[#FF759F] text-[#FF759F]" />
            <span>{BRAND_SLOGAN}</span>
            <Heart aria-hidden="true" className="w-3 h-3 fill-[#FF759F] text-[#FF759F]" />
          </span>
          <h1 className="font-display text-[1.95rem] sm:text-4xl md:text-[3rem] font-semibold tracking-tight leading-[1.06] text-[#8E2949] mt-1.5 drop-shadow-[0_2px_0_#FFE0EC]">
            Koleksi Hampers
          </h1>
        </section>

        {/* 3. Centered Coverflow Carousel (Kiri Redup — Tengah Aktif — Kanan Redup) */}
        <main className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-4 flex flex-col items-center justify-center relative overflow-visible">
          {editions.length === 0 ? (
            <div className="w-full max-w-xl bg-white rounded-3xl border-[4px] border-white ring-2 ring-[#FFC2D4] p-10 text-center shadow-soft-pink">
              <Gift aria-hidden="true" className="w-10 h-10 text-[#FF85A2] mx-auto mb-3" />
              <p className="font-display font-semibold text-lg text-[#8E2949]">
                Belum ada edisi hampers yang aktif saat ini.
              </p>
            </div>
          ) : (
            <div
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoveredCenter(false)}
              className="group/deck relative isolate mt-9 sm:mt-11 md:mt-12 w-[72vw] max-w-[290px] sm:w-full sm:max-w-[380px] md:max-w-[430px] h-[min(42dvh,335px)] sm:h-[min(45dvh,385px)] md:h-[min(49dvh,445px)] overflow-visible"
            >
              {/* Barisan 6 Stiker Kucing Mengintip di belakang kartu tengah */}
              <div
                aria-hidden="true"
                style={{ zIndex: 35 }}
                className="pointer-events-none absolute left-0 right-0 bottom-full -mb-3 sm:-mb-4 md:-mb-5 flex items-end justify-center gap-0.5 sm:gap-1.5 md:gap-2 px-1 overflow-visible transition-transform duration-300 ease-silky group-hover/deck:-translate-y-1"
              >
                {STICKER_CONFIG.map((sticker, sIdx) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={sticker.src}
                    src={sticker.src}
                    alt=""
                    loading="eager"
                    className={`w-10 sm:w-13 md:w-16 lg:w-[70px] h-auto object-contain bg-transparent select-none drop-shadow-[0_4px_10px_rgba(142,41,73,0.16)] ${sticker.className} ${
                      sIdx % 2 === 0 ? "opacity-95" : "opacity-100"
                    }`}
                  />
                ))}
              </div>

              {virtualSlots.map(({ ed, realIdx, vIdx }) => {
                const theme = FRAME_THEMES[realIdx % FRAME_THEMES.length];
                const isReady = ed.max_stock > 0;
                const isCenter = vIdx === activeVirtualIdx;

                let slotRel = (((vIdx - activeVirtualIdx) % vTotal) + vTotal) % vTotal;
                if (vTotal > 1 && slotRel > vTotal / 2) slotRel -= vTotal;
                const isVisibleInDeck = Math.abs(slotRel) <= 1;

                return (
                  <div
                    key={`${ed.id}__v${vIdx}`}
                    ref={(el) => {
                      cardRefs.current[vIdx] = el;
                    }}
                    aria-hidden={!isVisibleInDeck}
                    style={{ willChange: "transform, opacity" }}
                    className="absolute inset-0 will-change-transform overflow-visible"
                  >
                    <Link
                      href={`/order/${ed.slug}`}
                      tabIndex={isCenter ? 0 : -1}
                      onClick={(e) => {
                        if (!isCenter && vTotal > 1) {
                          e.preventDefault();
                          let delta =
                            (((vIdx - Math.round(targetFloatRef.current)) % vTotal) + vTotal) %
                            vTotal;
                          if (delta > vTotal / 2) delta -= vTotal;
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
                            <h2 className="font-display text-base sm:text-xl font-semibold tracking-tight leading-tight text-[#6D213C] line-clamp-1">
                              {ed.name}
                            </h2>
                            <p className="text-[11px] sm:text-xs text-[#7D4459] font-medium line-clamp-1 mt-0.5">
                              {ed.description || ed.item_names.join(" • ")}
                            </p>
                          </div>

                          <span className="inline-flex items-center justify-center px-4 sm:px-5 py-1.5 sm:py-2 rounded-full bg-[#8E2949] text-white shadow-[0_3px_0_#FFD1E3] group-hover:bg-[#FF85A2] group-hover:text-[#4A1527] text-xs font-bold shrink-0 transition-all duration-200 ease-silky">
                            {isCenter ? "Pesan" : "Lihat"}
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

        {/* 4. Kontrol Carousel Kiri-Kanan & Jelly Pills Bawah */}
        <footer className="shrink-0 mt-4 md:mt-5 px-4 sm:px-6 pb-4 sm:pb-5 pt-1 flex flex-col items-center gap-2.5 z-20">
          {total > 1 && (
            <div className="flex items-center gap-2.5">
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
              <div className="p-4 rounded-2xl bg-white border border-[#FFD6E5] flex gap-3.5 shadow-2xs">
                <span className="w-7 h-7 rounded-full bg-[#FFE2EC] text-[#8E2949] font-display font-bold text-xs flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <p className="font-bold text-[#6D213C]">Pilih Edisi di Tengah</p>
                  <p className="text-[#7D4459] mt-0.5 leading-relaxed">
                    Swipe kiri/kanan atau scroll untuk menggeser koleksi, lalu klik kartu tengah
                    untuk detail &amp; video unboxing.
                  </p>
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-[#FFD6E5] flex gap-3.5 shadow-2xs">
                <span className="w-7 h-7 rounded-full bg-[#FFE2EC] text-[#8E2949] font-display font-bold text-xs flex items-center justify-center shrink-0">
                  2
                </span>
                <div>
                  <p className="font-bold text-[#6D213C]">Isi Detail &amp; Wish Card</p>
                  <p className="text-[#7D4459] mt-0.5 leading-relaxed">
                    Lengkapi pengirim, penerima, ucapan personal, serta opsi kardus pelapis luar
                    jika kirim luar kota.
                  </p>
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-[#FFD6E5] flex gap-3.5 shadow-2xs">
                <span className="w-7 h-7 rounded-full bg-[#FFE2EC] text-[#8E2949] font-display font-bold text-xs flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <p className="font-bold text-[#6D213C]">Konfirmasi &amp; Lacak Real-Time</p>
                  <p className="text-[#7D4459] mt-0.5 leading-relaxed">
                    Pesanan tersimpan &amp; siap dikonfirmasi ke WhatsApp Admin resmi {storeName}.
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
                    className="group bg-white rounded-3xl border-[3px] border-white ring-2 ring-[#FFD1E3] hover:ring-[#FF85A2] overflow-hidden flex flex-col justify-between transition-all duration-300 ease-silky shadow-soft-pink hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FF85A2]"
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
                        <h3 className="font-display text-base sm:text-lg font-semibold text-[#6D213C] truncate">
                          {ed.name}
                        </h3>
                        <p className="text-xs font-bold tabular-nums text-[#B83260] mt-0.5">
                          {formatRupiah(ed.selling_price)}
                        </p>
                      </div>
                      <span className="inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-[#8E2949] text-white group-hover:bg-[#FF85A2] group-hover:text-[#4A1527] text-xs font-bold shrink-0 transition-colors duration-300 ease-silky">
                        Pilih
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
