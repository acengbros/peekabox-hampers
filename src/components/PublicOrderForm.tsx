"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Gift,
  ShieldCheck,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  Search,
  ArrowLeft,
  Play,
  PackageCheck,
  Download,
  QrCode,
  AlertCircle,
} from "lucide-react";
import { formatRupiah } from "@/lib/bom";
import {
  BRAND_SLOGAN,
  STORE_EMAIL,
  STORE_EMAIL_URL,
  STORE_INSTAGRAM_HANDLE,
  STORE_INSTAGRAM_URL,
  STORE_QRIS_IMAGE,
  STORE_TIKTOK_HANDLE,
  STORE_TIKTOK_URL,
  STORE_WA_DISPLAY,
  STORE_WA_URL,
} from "@/lib/brand";

interface EditionPublicOption {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  video_url: string | null;
  selling_price: number;
  max_stock: number;
  item_names: string[];
  bom_display?: {
    sku_code?: string;
    name: string;
    category: string;
    qty_label: string;
  }[];
}

interface Props {
  storeName: string;
  editions: EditionPublicOption[];
  initialSlug: string;
  outerBoxFee: number;
  paymentInfo?: string;
  comingSoon?: boolean;
}

const QUICK_WISH_TEMPLATES: { label: string; buildText: (to: string, from: string) => string }[] = [
  {
    label: "Ulang Tahun",
    buildText: (to, from) =>
      `Happy Birthday${to ? ` ${to}` : ""}! Semoga panjang umur, sehat selalu, dan semua impiannya tercapai ya.${from ? ` — ${from}` : ""}`,
  },
  {
    label: "Anniversary",
    buildText: (to, from) =>
      `Happy Anniversary${to ? ` ${to}` : ""}! Terima kasih sudah jadi alasan bahagia setiap hari. Semoga selalu langgeng dan penuh berkah.${from ? ` — ${from}` : ""}`,
  },
  {
    label: "Wisuda",
    buildText: (to, from) =>
      `Selamat atas kelulusannya${to ? ` ${to}` : ""}! Semoga ilmunya berkah dan langkah barunya makin sukses gemilang.${from ? ` — ${from}` : ""}`,
  },
];

const CONFETTI_PIECES = [
  { left: "10%", cx: "-18px", cy: "140px", cr: "180deg", delay: "0ms", color: "#FF85A2" },
  { left: "16%", cx: "16px", cy: "165px", cr: "-190deg", delay: "70ms", color: "#FFB3C7" },
  { left: "22%", cx: "-24px", cy: "130px", cr: "220deg", delay: "40ms", color: "#F7CEAC" },
  { left: "28%", cx: "20px", cy: "175px", cr: "-150deg", delay: "110ms", color: "#8E2949" },
  { left: "34%", cx: "-14px", cy: "150px", cr: "240deg", delay: "20ms", color: "#FF85A2" },
  { left: "40%", cx: "26px", cy: "160px", cr: "-210deg", delay: "90ms", color: "#FFD1E3" },
  { left: "46%", cx: "-20px", cy: "170px", cr: "170deg", delay: "50ms", color: "#F7CEAC" },
  { left: "52%", cx: "18px", cy: "145px", cr: "-230deg", delay: "130ms", color: "#FF759F" },
  { left: "58%", cx: "-28px", cy: "165px", cr: "200deg", delay: "30ms", color: "#8E2949" },
  { left: "64%", cx: "22px", cy: "135px", cr: "-170deg", delay: "80ms", color: "#FFB3C7" },
  { left: "70%", cx: "-16px", cy: "170px", cr: "215deg", delay: "60ms", color: "#FF85A2" },
  { left: "76%", cx: "24px", cy: "155px", cr: "-200deg", delay: "120ms", color: "#F7CEAC" },
  { left: "82%", cx: "-22px", cy: "140px", cr: "190deg", delay: "15ms", color: "#FFD1E3" },
  { left: "88%", cx: "14px", cy: "168px", cr: "-180deg", delay: "95ms", color: "#FF759F" },
] as const;

export default function PublicOrderForm({
  storeName,
  editions,
  initialSlug,
  outerBoxFee,
  comingSoon = false,
}: Props) {
  const initialEd = editions.find((e) => e.slug === initialSlug) || editions[0];
  const [selectedSlug, setSelectedSlug] = useState(initialEd?.slug || "");
  const [quantity, setQuantity] = useState(1);
  const [useOuterBox, setUseOuterBox] = useState(false);
  const [senderName, setSenderName] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [wishCardText, setWishCardText] = useState("");
  const [specialNote, setSpecialNote] = useState("");

  // AI Wish Card Helper
  const [aiOpen, setAiOpen] = useState(false);
  const [aiTheme, setAiTheme] = useState("Ulang Tahun");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOptions, setAiOptions] = useState<string[]>([]);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  useEffect(() => {
    if (!showConfetti) return;
    const t = setTimeout(() => setShowConfetti(false), 1700);
    return () => clearTimeout(t);
  }, [showConfetti]);

  async function generateWishOptions() {
    setAiLoading(true);
    setAiNotice(null);
    try {
      const res = await fetch("/api/ai/wish-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme: aiTheme,
          recipientName,
          senderName,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.options)) {
        setAiOptions(data.options);
        if (data.notice) setAiNotice(data.notice);
      }
    } finally {
      setAiLoading(false);
    }
  }

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const errorSummaryRef = useRef<HTMLDivElement | null>(null);
  const [submitted, setSubmitted] = useState<{
    order_number: string;
    total_price: number;
    whatsappUrl: string;
  } | null>(null);

  const selectedEdition = editions.find((e) => e.slug === selectedSlug) || initialEd;
  const maxOrderQty =
    selectedEdition && selectedEdition.max_stock > 0 ? selectedEdition.max_stock : 20;
  const totalPrice =
    (selectedEdition?.selling_price || 0) * quantity + (useOuterBox ? outerBoxFee * quantity : 0);

  function validateOrderFields(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxOrderQty) {
      errs.quantity =
        selectedEdition && selectedEdition.max_stock > 0
          ? `Jumlah harus antara 1 sampai ${selectedEdition.max_stock} paket.`
          : "Jumlah paket minimal 1 dan maksimal 20.";
    }
    if (!senderName.trim()) {
      errs.sender_name = "Nama pengirim wajib diisi.";
    }
    if (!recipientName.trim()) {
      errs.recipient_name = "Nama penerima wajib diisi.";
    }
    const phoneDigits = recipientPhone.replace(/[^\d]/g, "");
    if (!recipientPhone.trim() || phoneDigits.length < 8 || phoneDigits.length > 16) {
      errs.recipient_phone = "No. WhatsApp / HP penerima wajib diisi (8–16 digit).";
    }
    if (!shippingAddress.trim() || shippingAddress.trim().length < 8) {
      errs.shipping_address = "Alamat lengkap pengiriman wajib diisi (minimal 8 karakter).";
    }
    if (wishCardText.trim().length > 180) {
      errs.wish_card_text = "Pesan wish card maksimal 180 karakter.";
    }
    return errs;
  }

  function validateSingleField(field: string, value: string) {
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (field === "sender_name") {
        if (!value.trim()) next.sender_name = "Nama pengirim wajib diisi.";
        else delete next.sender_name;
      } else if (field === "recipient_name") {
        if (!value.trim()) next.recipient_name = "Nama penerima wajib diisi.";
        else delete next.recipient_name;
      } else if (field === "recipient_phone") {
        const d = value.replace(/[^\d]/g, "");
        if (!value.trim() || d.length < 8 || d.length > 16) {
          next.recipient_phone = "No. WhatsApp / HP penerima wajib diisi (8–16 digit).";
        } else {
          delete next.recipient_phone;
        }
      } else if (field === "shipping_address") {
        if (!value.trim() || value.trim().length < 8) {
          next.shipping_address = "Alamat lengkap pengiriman wajib diisi (minimal 8 karakter).";
        } else {
          delete next.shipping_address;
        }
      }
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (comingSoon || !selectedEdition) return;

    const clientErrors = validateOrderFields();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setErrorMsg("Mohon lengkapi kolom wajib bertanda * terlebih dahulu.");
      requestAnimationFrame(() => {
        errorSummaryRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        errorSummaryRef.current?.focus();
      });
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setFieldErrors({});

    try {
      const res = await fetch("/api/public-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          edition_slug: selectedEdition.slug,
          quantity,
          use_outer_box: useOuterBox,
          sender_name: senderName,
          recipient_name: recipientName,
          recipient_phone: recipientPhone,
          shipping_address: shippingAddress,
          wish_card_text: wishCardText,
          special_note: specialNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors && typeof data.fieldErrors === "object") {
          setFieldErrors(data.fieldErrors);
        }
        throw new Error(data.error || "Gagal membuat pesanan.");
      }

      setSubmitted({
        order_number: data.order.order_number,
        total_price: data.order.total_price,
        whatsappUrl: data.whatsappUrl,
      });
      setShowConfetti(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
      requestAnimationFrame(() => {
        errorSummaryRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        errorSummaryRef.current?.focus();
      });
    } finally {
      setSubmitting(false);
    }
  }

  const rawBomItems =
    selectedEdition?.bom_display && selectedEdition.bom_display.length > 0
      ? selectedEdition.bom_display
      : (selectedEdition?.item_names || []).map((name) => ({
          sku_code: undefined,
          name,
          category: "ISI_HAMPERS",
          qty_label: "1x",
        }));

  const displayItems = rawBomItems.filter(
    (item) =>
      item.category === "ISI_HAMPERS" ||
      item.sku_code === "PKG-WISH-CARD" ||
      /wish\s*card|stiker|sticker/i.test(item.name)
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-2 bg-kawaii-blush text-[#5E2338]">
      {/* ================================================================ */}
      {/* PANEL KANAN (50% Desktop / Atas di HP): VIDEO UNBOXING / PREVIEW */}
      {/* ================================================================ */}
      <aside className="order-1 lg:order-2 relative lg:sticky lg:top-0 lg:h-screen bg-gradient-to-br from-[#FFD6E6] via-[#FFEBF3] to-[#FFF5EA] border-b lg:border-b-0 lg:border-l border-[#FFD1E3] flex flex-col items-center justify-center p-6 sm:p-10 overflow-hidden">
        {/* Tombol Bulat Kembali di Pojok Kanan Atas */}
        <Link
          href="/"
          title="Kembali ke Katalog"
          aria-label="Kembali ke Katalog"
          className="cursor-pointer absolute top-5 right-5 z-20 w-11 h-11 rounded-full bg-white border-2 border-[#FFD1E3] text-[#8E2949] hover:bg-[#8E2949] hover:text-white hover:border-[#8E2949] hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] shadow-soft-pink flex items-center justify-center transition-all duration-300 ease-silky"
        >
          <ArrowLeft aria-hidden="true" className="w-5 h-5" />
        </Link>

        {/* Dekorasi label */}
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#8E2949] text-white border-2 border-white/80 text-xs font-bold shadow-sm">
            {selectedEdition?.video_url ? (
              <>
                <Play aria-hidden="true" className="w-3 h-3 fill-[#FF9BB7] text-[#FF9BB7]" /> Video Unboxing
              </>
            ) : (
              <>
                <Sparkles aria-hidden="true" className="w-3 h-3 text-[#FF9BB7]" /> Curated Gift Preview
              </>
            )}
          </span>
        </div>

        {/* Bingkai Polaroid Kawaii */}
        <div className="w-full max-w-[330px] sm:max-w-[370px] aspect-[9/13] rounded-[28px] border-[5px] border-white ring-2 ring-[#FFC2D4] bg-[#FFF8FA] shadow-[0_22px_50px_-14px_rgba(255,117,159,0.45)] overflow-hidden relative">
          {selectedEdition?.video_url ? (
            <video
              key={selectedEdition.video_url}
              src={selectedEdition.video_url}
              poster={selectedEdition.image_url || undefined}
              autoPlay
              loop
              muted
              playsInline
              className="w-full h-full object-cover"
            />
          ) : selectedEdition?.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={selectedEdition.image_url}
              alt={selectedEdition.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-b from-[#FFF6F9] to-[#FFEBF2] flex flex-col items-center justify-center p-6 text-center gap-3">
              <div className="w-16 h-16 rounded-2xl bg-[#8E2949] text-[#FF9BB7] flex items-center justify-center shadow-soft-pink">
                <Gift aria-hidden="true" className="w-8 h-8" />
              </div>
              <p className="font-display text-2xl font-semibold text-[#6D213C]">
                {selectedEdition?.name}
              </p>
              <p className="font-display text-xs font-medium text-[#8E2949]">{BRAND_SLOGAN}</p>
            </div>
          )}

          {/* Overlay caption bawah di bingkai */}
          <div className="absolute bottom-3 left-3 right-3 px-4 py-2.5 rounded-2xl bg-white/92 backdrop-blur-md border border-[#FFD1E3] shadow-sm flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#8E2949]">{storeName}</p>
              <p className="font-display text-sm font-semibold truncate text-[#6D213C]">
                {selectedEdition?.name}
              </p>
            </div>
            <span className="tabular-nums px-3 py-1 rounded-full bg-[#8E2949] text-white text-xs font-bold shrink-0">
              {formatRupiah(selectedEdition?.selling_price || 0)}
            </span>
          </div>
        </div>

        <p className="mt-4 font-display text-sm font-medium text-[#8E2949] text-center">
          {BRAND_SLOGAN}
        </p>
      </aside>

      {/* ================================================================ */}
      {/* PANEL KIRI (50% Desktop / Bawah di HP): DETAIL + FORM PEMESANAN  */}
      {/* ================================================================ */}
      <section className="order-2 lg:order-1 bg-[#FFF8FA] px-5 pt-7 pb-32 sm:px-10 lg:py-10">
        <div className="max-w-xl mx-auto space-y-6">
          {/* Header PeekaBoox */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <Link href="/" className="flex items-center group" aria-label={storeName}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-text-only.png"
                alt={storeName}
                className="h-11 sm:h-12 w-auto object-contain group-hover:scale-105 transition-transform duration-300 ease-silky"
              />
            </Link>

            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="min-h-[40px] inline-flex items-center px-4 py-1.5 rounded-full bg-white border-2 border-[#FFD1E3] text-xs font-bold text-[#7D4459] hover:bg-[#FFEBF2] hover:text-[#8E2949] transition-colors"
              >
                Katalog
              </Link>
              <Link
                href="/cek-pesanan"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white border-2 border-[#FFD1E3] text-xs font-bold text-[#8E2949] hover:bg-[#FFEBF2] shadow-2xs transition-colors"
              >
                <Search aria-hidden="true" className="w-3.5 h-3.5 text-[#FF759F]" /> Cek Pesanan
              </Link>
            </div>
          </div>

          {/* Switcher Edisi Cepat */}
          {editions.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {editions.map((ed) => {
                const active = ed.slug === selectedSlug;
                return (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => setSelectedSlug(ed.slug)}
                    className={`cursor-pointer px-4 py-1.5 rounded-full text-xs font-bold border-2 transition-all duration-200 ease-silky ${
                      active
                        ? "bg-[#8E2949] text-white border-[#8E2949] shadow-xs"
                        : "bg-white text-[#7D4459] border-[#FFD1E3] hover:border-[#FF85A2] hover:bg-[#FFF5F8]"
                    }`}
                  >
                    {ed.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* Judul Edisi, Harga & Rincian Isi Hampers */}
          {selectedEdition && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-1.5">
                  <span
                    className={`inline-block px-3 py-0.5 rounded-full text-xs font-bold ${
                      selectedEdition.max_stock > 0
                        ? "bg-[#FF9BB7] text-[#4A1527]"
                        : "bg-[#8E2949] text-white"
                    }`}
                  >
                    {selectedEdition.max_stock > 0
                      ? `Ready Stock • ${selectedEdition.max_stock} paket`
                      : "Pre-Order"}
                  </span>
                  <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#6D213C]">
                    {selectedEdition.name}
                  </h1>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs font-bold text-[#8E2949]">Harga Paket</p>
                  <p className="tabular-nums text-2xl sm:text-3xl font-extrabold text-[#8E2949]">
                    {formatRupiah(selectedEdition.selling_price)}
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#7D4459] leading-relaxed">
                {selectedEdition.description ||
                  `Paket hampers spesial kurasi ${storeName} lengkap dengan packaging manis dan kartu ucapan personal untuk orang tersayang.`}
              </p>

              {/* Rincian Isi Hampers */}
              <div className="bg-white rounded-3xl p-5 shadow-2xs border-2 border-[#FFD6E5] space-y-3">
                <p className="text-xs font-extrabold text-[#8E2949] flex items-center gap-1.5">
                  <PackageCheck aria-hidden="true" className="w-4 h-4 text-[#FF85A2]" />
                  Di Dalam Paket Spesial Ini Kamu Mendapatkan:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {displayItems.map((item, idx) => (
                    <div
                      key={`${item.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FFF6F9] border border-[#FFD6E5] text-xs"
                    >
                      <span className="font-semibold text-[#6D213C] leading-snug break-words">
                        {item.name}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#FFD1E3] text-[11px] font-bold tabular-nums text-[#8E2949] shrink-0">
                        {item.qty_label}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF6F9] border border-[#FFD6E5] text-xs font-semibold text-[#7D4459]">
                  <ShieldCheck aria-hidden="true" className="w-3.5 h-3.5 text-[#8E2949] shrink-0" />
                  Sudah termasuk packaging aman
                </p>
              </div>
            </div>
          )}

          {/* Form Pemesanan Lengkap */}
          {submitted ? (
            <div className="relative overflow-hidden bg-white/90 backdrop-blur-md rounded-3xl border border-[#FAD1DE]/80 p-6 sm:p-7 text-center space-y-4 shadow-soft-pink animate-peekaboox-modal">
              {showConfetti && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-52 overflow-hidden z-20"
                >
                  {CONFETTI_PIECES.map((c, idx) => (
                    <span
                      key={idx}
                      style={
                        {
                          left: c.left,
                          top: "-6px",
                          backgroundColor: c.color,
                          animationDelay: c.delay,
                          "--cx": c.cx,
                          "--cy": c.cy,
                          "--cr": c.cr,
                        } as React.CSSProperties
                      }
                      className={`animate-peekaboox-confetti absolute ${
                        idx % 2 === 0 ? "w-2.5 h-2.5 rounded-full" : "w-2 h-3 rounded-xs"
                      }`}
                    />
                  ))}
                </div>
              )}

              <div className="animate-peekaboox-pop w-14 h-14 rounded-2xl bg-[#FFEBF0] text-[#8E2949] flex items-center justify-center mx-auto shadow-xs relative z-10">
                <CheckCircle2 aria-hidden="true" className="w-8 h-8 text-[#FF85A2]" />
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-[#8E2949]">
                  Pesanan Berhasil Dicatat
                </p>
                <h2 className="text-xl font-black text-[#6D213C] mt-0.5">
                  No. Order: {submitted.order_number}
                </h2>
              </div>

              <div className="rounded-2xl bg-[#FFF5F8] border-2 border-[#FFD1E3] p-4 text-left space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#7D4459] font-semibold">Estimasi Subtotal Produk</span>
                  <span className="tabular-nums text-lg font-black text-[#6D213C]">
                    {formatRupiah(submitted.total_price)}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-[#8E2949]">
                  Belum termasuk ongkir. Simpan No. Order di atas untuk melacak status pesananmu.
                </p>
              </div>

              {/* QRIS Payment Card (untouched public/qris.jpg) */}
              <div className="rounded-2xl bg-white border-2 border-[#FFD1E3] p-4 sm:p-5 space-y-3 text-center">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFEBF2] text-[#8E2949] text-xs font-extrabold">
                  <QrCode aria-hidden="true" className="w-3.5 h-3.5" />
                  Bayar setelah total dikonfirmasi admin
                </div>
                <p className="text-xs text-[#7D4459] leading-relaxed">
                  Klik tombol WhatsApp di bawah agar admin menghitung total + ongkir. Setelah
                  dikonfirmasi, scan atau unduh QRIS resmi <strong>PEEK A BOOX</strong> lalu kirim
                  bukti transfer di chat WhatsApp.
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={STORE_QRIS_IMAGE}
                  alt="QRIS PeekaBoox a.n. PEEK A BOOX"
                  className="w-full max-w-[260px] h-auto mx-auto rounded-2xl border border-[#FFD1E3] shadow-sm bg-white"
                />
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <a
                    href={STORE_QRIS_IMAGE}
                    download="QRIS-PeekaBoox.jpg"
                    className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#FFF5F8] border-2 border-[#E6B2C3] text-[#6D213C] font-bold text-xs sm:text-sm hover:bg-[#FFEBF2] transition-colors"
                  >
                    <Download aria-hidden="true" className="w-4 h-4 text-[#8E2949]" />
                    Unduh QRIS
                  </a>
                  <a
                    href={submitted.whatsappUrl}
                    className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#8E2949] text-white font-extrabold text-xs sm:text-sm hover:bg-[#6D213C] active:scale-[0.98] transition-all duration-200 shadow-soft-pink"
                  >
                    <MessageCircle aria-hidden="true" className="w-4 h-4" />
                    Konfirmasi via WhatsApp
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <form id="public-order-form" noValidate onSubmit={handleSubmit} className="space-y-4">
              {comingSoon && (
                <div
                  role="status"
                  className="p-4 rounded-2xl bg-[#8E2949] text-white border-2 border-[#FFD1E3] text-xs sm:text-sm font-semibold shadow-soft-pink"
                >
                  <p className="font-extrabold">Mode Segera Buka</p>
                  <p className="text-[#FFEBF2] mt-0.5 leading-relaxed">
                    Toko belum dibuka untuk pemesanan baru. Kamu tetap dapat melihat katalog dan
                    rincian isi paket hampers di halaman ini.
                  </p>
                </div>
              )}

              {errorMsg && (
                <div
                  ref={errorSummaryRef}
                  tabIndex={-1}
                  role="alert"
                  className="p-3.5 rounded-2xl bg-red-50 border-2 border-red-300 text-red-800 text-xs sm:text-sm font-semibold flex items-start gap-2 focus:outline-none focus:ring-2 focus:ring-red-400"
                >
                  <AlertCircle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                  <div className="space-y-1">
                    <p>{errorMsg}</p>
                    {Object.keys(fieldErrors).length > 1 && (
                      <ul className="list-disc pl-4 space-y-0.5 text-xs font-medium">
                        {Object.entries(fieldErrors).map(([k, v]) => (
                          <li key={k}>{v}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {/* Blok 1: Qty & Kardus Pelapis Luar */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border-2 border-[#FFD6E5]">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
                  <div className="p-3.5 rounded-2xl bg-[#FFF5F8] border-2 border-[#E6B2C3]">
                    <label
                      htmlFor="order-quantity"
                      className="block text-xs font-bold text-[#6D213C] mb-1"
                    >
                      Jumlah Paket *
                    </label>
                    <input
                      id="order-quantity"
                      type="number"
                      min={1}
                      max={maxOrderQty}
                      value={quantity}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setQuantity(Number.isFinite(val) ? Math.max(1, Math.min(maxOrderQty, val)) : 1);
                      }}
                      className={`w-full px-3 py-2 rounded-xl bg-white border-2 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 transition-all duration-200 ${
                        fieldErrors.quantity
                          ? "border-red-500 bg-red-50/40"
                          : "border-[#DFA8BA] focus:border-[#8E2949]"
                      }`}
                    />
                    {fieldErrors.quantity && (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">
                        {fieldErrors.quantity}
                      </p>
                    )}
                  </div>

                  <label className="sm:col-span-2 flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFEBF0]/80 border-2 border-[#FFD1E3] cursor-pointer hover:bg-[#FFEBF0] transition-colors duration-200">
                    <input
                      type="checkbox"
                      checked={useOuterBox}
                      onChange={(e) => setUseOuterBox(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-[#8E2949]"
                    />
                    <div className="text-xs">
                      <p className="font-extrabold text-[#6D213C] flex items-center gap-1.5">
                        <ShieldCheck aria-hidden="true" className="w-4 h-4 text-[#FF85A2]" />
                        Tambah Kardus Pelapis Luar (+{formatRupiah(outerBoxFee)}/paket)
                      </p>
                      <p className="text-[#7D4459] mt-0.5">
                        Direkomendasikan untuk pengiriman luar kota agar box hampers tetap mulus &amp;
                        aman.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Blok 2: Detail Pengirim & Penerima */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border-2 border-[#FFD6E5] space-y-3.5">
                <p className="block text-xs font-black uppercase tracking-wider text-[#8E2949]">
                  Detail Pengirim &amp; Penerima (Wajib *)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <label
                      htmlFor="order-sender-name"
                      className="block text-xs font-bold mb-1 text-[#6D213C]"
                    >
                      Nama Pengirim (From) *
                    </label>
                    <input
                      id="order-sender-name"
                      required
                      aria-invalid={Boolean(fieldErrors.sender_name)}
                      placeholder="Contoh: Nadia"
                      value={senderName}
                      onChange={(e) => {
                        setSenderName(e.target.value);
                        if (fieldErrors.sender_name) validateSingleField("sender_name", e.target.value);
                      }}
                      onBlur={(e) => validateSingleField("sender_name", e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl bg-white border-2 focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 transition-all duration-200 ${
                        fieldErrors.sender_name
                          ? "border-red-500 bg-red-50/40"
                          : "border-[#DFA8BA] focus:border-[#8E2949]"
                      }`}
                    />
                    {fieldErrors.sender_name && (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">
                        {fieldErrors.sender_name}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="order-recipient-name"
                      className="block text-xs font-bold mb-1 text-[#6D213C]"
                    >
                      Nama Penerima (To) *
                    </label>
                    <input
                      id="order-recipient-name"
                      required
                      aria-invalid={Boolean(fieldErrors.recipient_name)}
                      placeholder="Contoh: Clarissa"
                      value={recipientName}
                      onChange={(e) => {
                        setRecipientName(e.target.value);
                        if (fieldErrors.recipient_name) {
                          validateSingleField("recipient_name", e.target.value);
                        }
                      }}
                      onBlur={(e) => validateSingleField("recipient_name", e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl bg-white border-2 focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 transition-all duration-200 ${
                        fieldErrors.recipient_name
                          ? "border-red-500 bg-red-50/40"
                          : "border-[#DFA8BA] focus:border-[#8E2949]"
                      }`}
                    />
                    {fieldErrors.recipient_name && (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">
                        {fieldErrors.recipient_name}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <label
                      htmlFor="order-recipient-phone"
                      className="block text-xs font-bold mb-1 text-[#6D213C]"
                    >
                      No. WhatsApp / HP Penerima *
                    </label>
                    <input
                      id="order-recipient-phone"
                      type="tel"
                      inputMode="tel"
                      required
                      aria-invalid={Boolean(fieldErrors.recipient_phone)}
                      placeholder="081234567890"
                      value={recipientPhone}
                      onChange={(e) => {
                        setRecipientPhone(e.target.value);
                        if (fieldErrors.recipient_phone) {
                          validateSingleField("recipient_phone", e.target.value);
                        }
                      }}
                      onBlur={(e) => validateSingleField("recipient_phone", e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl bg-white border-2 focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 transition-all duration-200 ${
                        fieldErrors.recipient_phone
                          ? "border-red-500 bg-red-50/40"
                          : "border-[#DFA8BA] focus:border-[#8E2949]"
                      }`}
                    />
                    {fieldErrors.recipient_phone && (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">
                        {fieldErrors.recipient_phone}
                      </p>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="order-shipping-address"
                      className="block text-xs font-bold mb-1 text-[#6D213C]"
                    >
                      Alamat Pengiriman Lengkap *
                    </label>
                    <textarea
                      id="order-shipping-address"
                      rows={2}
                      required
                      aria-invalid={Boolean(fieldErrors.shipping_address)}
                      placeholder="Jalan, No. Rumah, Kec, Kota, Kode Pos"
                      value={shippingAddress}
                      onChange={(e) => {
                        setShippingAddress(e.target.value);
                        if (fieldErrors.shipping_address) {
                          validateSingleField("shipping_address", e.target.value);
                        }
                      }}
                      onBlur={(e) => validateSingleField("shipping_address", e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl bg-white border-2 focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 transition-all duration-200 ${
                        fieldErrors.shipping_address
                          ? "border-red-500 bg-red-50/40"
                          : "border-[#DFA8BA] focus:border-[#8E2949]"
                      }`}
                    />
                    {fieldErrors.shipping_address && (
                      <p className="mt-1 text-[11px] font-semibold text-red-600">
                        {fieldErrors.shipping_address}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Blok 3: Kartu Ucapan & Request Khusus */}
              <div className="bg-white rounded-2xl p-5 shadow-sm border-2 border-[#FFD6E5] space-y-3.5">
                <div className="text-sm space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="order-wish-card"
                      className="block text-xs font-black uppercase tracking-wider text-zinc-700"
                    >
                      Isi Pesan Wish Card (Kartu Ucapan)
                    </label>
                    <button
                      type="button"
                      onClick={() => setAiOpen(!aiOpen)}
                      className="cursor-pointer inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFEBF0] hover:bg-[#FF85A2]/30 border border-[#FF85A2]/60 text-[11px] font-bold text-[#141414] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-200 ease-silky"
                    >
                      <Sparkles aria-hidden="true" className="w-3 h-3 text-[#D81B60]" />
                      Bantu Tulis Ucapan
                    </button>
                  </div>

                  {/* Template Cepat 1-Klik */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-zinc-500">
                      Template Cepat:
                    </span>
                    {QUICK_WISH_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() =>
                          setWishCardText(
                            tpl.buildText(recipientName.trim(), senderName.trim()).slice(0, 180)
                          )
                        }
                        className="px-3 py-1 rounded-full bg-[#FFF5F8] hover:bg-[#141414] hover:text-[#FFB6C1] border border-[#FAD1DE]/80 text-[11px] font-bold text-[#141414] transition-all duration-200 ease-silky shadow-2xs"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>

                  {aiOpen && (
                    <div className="p-3.5 rounded-2xl bg-[#FFF5F8]/90 border border-[#FAD1DE]/80 space-y-2.5 animate-peekaboox-fade-in">
                      <div className="flex flex-wrap items-center gap-2">
                        {["Ulang Tahun", "Wisuda", "Semangat", "Romantis", "Umum"].map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setAiTheme(t)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all duration-200 ${
                              aiTheme === t
                                ? "bg-[#141414] text-[#FFB6C1] border-[#141414]"
                                : "bg-white text-zinc-700 border-[#FAD1DE]/80 hover:border-[#FF85A2]"
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={aiLoading}
                          onClick={generateWishOptions}
                          className="ml-auto px-3.5 py-1.5 rounded-full bg-[#FF85A2] text-[#141414] text-[11px] font-extrabold hover:bg-[#F48FB1] active:scale-95 transition-all duration-200"
                        >
                          {aiLoading ? "Menulis..." : "Buat 3 Opsi"}
                        </button>
                      </div>

                      {aiNotice && (
                        <p className="text-[10px] text-amber-800 font-medium">{aiNotice}</p>
                      )}

                      {aiOptions.length > 0 && (
                        <div className="space-y-1.5">
                          {aiOptions.map((opt, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setWishCardText(opt);
                                setAiOpen(false);
                              }}
                              style={{ animationDelay: `${idx * 75}ms` }}
                              className="animate-peekaboox-stagger w-full text-left p-2.5 rounded-xl bg-white border border-[#FAD1DE]/80 hover:border-[#FF85A2] text-xs text-[#141414] transition-all duration-200"
                            >
                              <p>{opt}</p>
                              <span className="text-[10px] text-zinc-400">
                                {opt.length}/180 karakter • Klik untuk pakai
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <textarea
                    id="order-wish-card"
                    rows={3}
                    maxLength={180}
                    placeholder="Tulis ucapan spesial Anda di sini (maks 180 karakter)..."
                    value={wishCardText}
                    onChange={(e) => setWishCardText(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#DFA8BA] focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 focus:border-[#8E2949] transition-all duration-200"
                  />
                  <p className="text-[11px] text-zinc-600 text-right">{wishCardText.length}/180 karakter</p>
                </div>

                <div className="text-sm">
                  <label
                    htmlFor="order-special-note"
                    className="block text-xs font-bold mb-1 text-[#6D213C]"
                  >
                    Instruksi Khusus (Opsional)
                  </label>
                  <input
                    id="order-special-note"
                    placeholder="Contoh: pita pink / tes lampu"
                    value={specialNote}
                    onChange={(e) => setSpecialNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#DFA8BA] focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 focus:border-[#8E2949] transition-all duration-200"
                  />
                </div>
              </div>

              {/* Alur Pembayaran QRIS */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border-2 border-[#FFD6E5] space-y-2">
                <p className="text-xs font-black uppercase tracking-wider text-[#8E2949] flex items-center gap-1.5">
                  <QrCode aria-hidden="true" className="w-4 h-4 text-[#FF85A2]" />
                  Alur Pembayaran (QRIS Only)
                </p>
                <p className="text-xs text-[#7D4459] leading-relaxed">
                  <strong>1. Kirim form ini</strong> &rarr;{" "}
                  <strong>2. Admin konfirmasi total + ongkir via WhatsApp</strong> &rarr;{" "}
                  <strong>3. Bayar lewat QRIS</strong> &rarr;{" "}
                  <strong>4. Kirim bukti transfer di WhatsApp</strong>.
                </p>
              </div>

              {/* Total & Submit CTA (Desktop & inline reference) */}
              <div className="bg-white rounded-3xl p-5 border-2 border-[#FFD6E5] shadow-soft-pink flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-[#8E2949]">Estimasi Total Tagihan</p>
                  <p className="tabular-nums text-2xl font-extrabold text-[#6D213C]">
                    {formatRupiah(totalPrice)}
                  </p>
                  <p className="text-[11px] font-semibold text-[#8E2949] mt-0.5">
                    Belum termasuk ongkir
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={comingSoon || submitting || !selectedEdition}
                  className="cursor-pointer min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#8E2949] text-white border-2 border-[#8E2949] shadow-[0_3px_0_#FFD1E3] hover:bg-[#FF85A2] hover:text-[#4A1527] hover:border-[#FF85A2] font-bold text-sm active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-200 ease-silky disabled:bg-zinc-200 disabled:text-zinc-500 disabled:border-zinc-300 disabled:shadow-none disabled:cursor-not-allowed"
                >
                  <MessageCircle aria-hidden="true" className="w-4 h-4" />
                  {comingSoon
                    ? "Segera Buka"
                    : submitting
                      ? "Memproses Pesanan..."
                      : "Pesan & Lanjut WhatsApp"}
                </button>
              </div>
            </form>
          )}

          {/* Footer Kontak Resmi PeekaBoox */}
          <footer className="pt-4 border-t border-[#FFD1E3] text-center sm:text-left text-xs text-[#7D4459] space-y-2">
            <div className="flex flex-wrap items-center justify-center sm:justify-between gap-x-4 gap-y-1.5">
              <a
                href={STORE_WA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold hover:text-[#8E2949] underline-offset-2 hover:underline"
              >
                WA {STORE_WA_DISPLAY}
              </a>
              <a
                href={STORE_INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold hover:text-[#8E2949] underline-offset-2 hover:underline"
              >
                IG {STORE_INSTAGRAM_HANDLE}
              </a>
              <a
                href={STORE_TIKTOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold hover:text-[#8E2949] underline-offset-2 hover:underline"
              >
                TikTok {STORE_TIKTOK_HANDLE}
              </a>
              <a
                href={STORE_EMAIL_URL}
                className="font-semibold hover:text-[#8E2949] underline-offset-2 hover:underline"
              >
                {STORE_EMAIL}
              </a>
            </div>
          </footer>
        </div>
      </section>

      {/* Sticky Bottom Checkout Bar Khusus HP (< lg) */}
      {!submitted && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t-2 border-[#FFD1E3] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-8px_rgba(142,41,73,0.16)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="tabular-nums text-base font-extrabold text-[#6D213C] leading-tight">
              {formatRupiah(totalPrice)}
            </p>
            <p className="text-[11px] font-semibold text-[#8E2949]">Belum termasuk ongkir</p>
          </div>
          <button
            type="submit"
            form="public-order-form"
            disabled={comingSoon || submitting || !selectedEdition}
            className="cursor-pointer min-h-[44px] shrink-0 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#8E2949] text-white font-bold text-xs shadow-sm active:scale-95 transition-transform disabled:bg-zinc-200 disabled:text-zinc-500 disabled:cursor-not-allowed"
          >
            <MessageCircle aria-hidden="true" className="w-3.5 h-3.5" />
            {comingSoon ? "Segera Buka" : submitting ? "Memproses..." : "Pesan"}
          </button>
        </div>
      )}
    </div>
  );
}
