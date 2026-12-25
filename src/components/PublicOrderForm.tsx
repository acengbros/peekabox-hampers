"use client";

import React, { useEffect, useState } from "react";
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
  Copy,
  Check,
  Wallet,
  Upload,
  X,
} from "lucide-react";
import { formatRupiah } from "@/lib/bom";
import { BRAND_SLOGAN, DEFAULT_PAYMENT_INFO } from "@/lib/brand";
import { compressImageToUpload } from "@/lib/image-compress";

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
  paymentInfo = DEFAULT_PAYMENT_INFO,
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
  const [copiedPayment, setCopiedPayment] = useState(false);
  const [paymentProofUrl, setPaymentProofUrl] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    order_number: string;
    total_price: number;
    whatsappUrl: string;
    hasProof: boolean;
  } | null>(null);

  const selectedEdition = editions.find((e) => e.slug === selectedSlug) || initialEd;
  const totalPrice =
    (selectedEdition?.selling_price || 0) * quantity + (useOuterBox ? outerBoxFee * quantity : 0);

  async function handleProofFileChange(file: File | null) {
    if (!file) return;
    setProofError(null);
    const allowed = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
    if (!allowed.has(file.type.toLowerCase())) {
      setProofError("Format bukti transfer harus JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setProofError("Ukuran screenshot bukti transfer maksimal 3 MB.");
      return;
    }

    setUploadingProof(true);
    try {
      const compressed = await compressImageToUpload(file, 1000, 0.8);
      const res = await fetch("/api/upload?folder=payment-proofs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl: compressed.dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengunggah bukti transfer.");
      setPaymentProofUrl(data.url);
    } catch (err: unknown) {
      setProofError(err instanceof Error ? err.message : "Gagal mengunggah bukti transfer.");
    } finally {
      setUploadingProof(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEdition) return;
    setSubmitting(true);
    setErrorMsg(null);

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
          payment_proof_url: paymentProofUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuat pesanan.");

      setSubmitted({
        order_number: data.order.order_number,
        total_price: data.order.total_price,
        whatsappUrl: data.whatsappUrl,
        hasProof: Boolean(paymentProofUrl),
      });
      setShowConfetti(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  }

  const displayItems =
    selectedEdition?.bom_display && selectedEdition.bom_display.length > 0
      ? selectedEdition.bom_display
      : (selectedEdition?.item_names || []).map((name) => ({
          name,
          category: "ISI_HAMPERS",
          qty_label: "1x",
        }));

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
      <section className="order-2 lg:order-1 bg-[#FFF8FA] px-5 py-7 sm:px-10 sm:py-10">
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
                      className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-[#FFF6F9] border border-[#FFD6E5] text-xs"
                    >
                      <span className="font-semibold text-[#6D213C] truncate">{item.name}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#FFD1E3] text-[11px] font-bold tabular-nums text-[#8E2949] shrink-0">
                        {item.qty_label}
                      </span>
                    </div>
                  ))}
                </div>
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

              <div className="animate-peekaboox-pop w-14 h-14 rounded-2xl bg-[#FFEBF0] text-[#141414] flex items-center justify-center mx-auto shadow-xs relative z-10">
                <CheckCircle2 className="w-8 h-8 text-[#FF85A2]" />
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-widest text-[#D81B60]">
                  Pesanan Berhasil Disimpan
                </p>
                <h2 className="text-xl font-black text-[#141414] mt-0.5">
                  No. Order: {submitted.order_number}
                </h2>
              </div>

              <div className="rounded-2xl bg-[#FFF5F8]/80 border border-[#FAD1DE]/70 p-4 text-left space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-600 font-semibold">Total Tagihan</span>
                  <span className="text-lg font-black text-[#141414]">
                    {formatRupiah(submitted.total_price)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#FAD1DE]/70 space-y-1.5">
                  <p className="text-[11px] font-black uppercase tracking-wider text-zinc-600 flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-[#FF85A2]" />
                    Info Pembayaran (Rekening / QRIS {storeName})
                  </p>
                  <p className="text-xs font-semibold text-[#141414] whitespace-pre-wrap leading-relaxed">
                    {paymentInfo}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(paymentInfo);
                      setCopiedPayment(true);
                      setTimeout(() => setCopiedPayment(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#FAD1DE]/80 text-[11px] font-bold text-[#141414] hover:bg-[#FFEBF0] transition-colors"
                  >
                    {copiedPayment ? (
                      <>
                        <Check className="w-3 h-3" /> Info Pembayaran Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Salin Info Rekening
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs text-zinc-700 leading-relaxed">
                Pesanan diterima dan <strong>menunggu verifikasi mutasi</strong>. Butuh bantuan
                langsung atau request khusus? Ketik{" "}
                <code className="px-1.5 py-0.5 rounded-md bg-[#141414] text-[#FFB6C1] font-bold">
                  Chat Admin
                </code>{" "}
                di WhatsApp untuk terhubung dengan tim kami.
              </div>

              <a
                href={submitted.whatsappUrl}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#141414] via-[#1f181c] to-[#D81B60]/90 text-[#FFF5F8] font-extrabold text-sm hover:brightness-110 active:scale-[0.98] transition-all duration-300 ease-silky shadow-soft-pink"
              >
                <MessageCircle className="w-4 h-4" />
                Kirim Konfirmasi ke WhatsApp
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-red-50/90 border border-red-200 text-red-700 text-sm font-medium">
                  {errorMsg}
                </div>
              )}

              {/* Blok 1: Qty & Kardus Pelapis Luar */}
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-5 shadow-sm border border-[#FAD1DE]/60">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
                  <div className="p-3.5 rounded-2xl bg-[#FFF5F8]/85 border border-[#FAD1DE]/70">
                    <label
                      htmlFor="order-quantity"
                      className="block text-xs font-bold text-zinc-700 mb-1"
                    >
                      Jumlah Paket
                    </label>
                    <input
                      id="order-quantity"
                      type="number"
                      min={1}
                      max={Math.max(1, selectedEdition?.max_stock || 10)}
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#FAD1DE]/80 font-bold text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 focus:border-[#FF85A2] transition-all duration-200"
                    />
                  </div>

                  <label className="sm:col-span-2 flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFEBF0]/80 border border-[#FAD1DE]/70 cursor-pointer hover:bg-[#FFEBF0] transition-colors duration-200">
                    <input
                      type="checkbox"
                      checked={useOuterBox}
                      onChange={(e) => setUseOuterBox(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-[#141414]"
                    />
                    <div className="text-xs">
                      <p className="font-extrabold text-[#141414] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#FF85A2]" />
                        Tambah Kardus Pelapis Luar (+{formatRupiah(outerBoxFee)}/paket)
                      </p>
                      <p className="text-zinc-600 mt-0.5">
                        Direkomendasikan untuk pengiriman luar kota agar box hampers tetap mulus &amp;
                        aman.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {/* Blok 2: Detail Pengirim & Penerima */}
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-5 shadow-sm border border-[#FAD1DE]/60 space-y-3.5">
                <label className="block text-xs font-black uppercase tracking-wider text-zinc-600">
                  Detail Pengirim &amp; Penerima
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <label
                      htmlFor="order-sender-name"
                      className="block text-xs font-semibold mb-1 text-zinc-700"
                    >
                      Nama Pengirim (From) *
                    </label>
                    <input
                      id="order-sender-name"
                      required
                      placeholder="Contoh: Nadia"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-[#FAD1DE]/80 focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 focus:border-[#FF85A2] transition-all duration-200"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="order-recipient-name"
                      className="block text-xs font-semibold mb-1 text-zinc-700"
                    >
                      Nama Penerima (To) *
                    </label>
                    <input
                      id="order-recipient-name"
                      required
                      placeholder="Contoh: Clarissa"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-[#FAD1DE]/80 focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 focus:border-[#FF85A2] transition-all duration-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <label
                      htmlFor="order-recipient-phone"
                      className="block text-xs font-semibold mb-1 text-zinc-700"
                    >
                      No. HP Penerima / WA
                    </label>
                    <input
                      id="order-recipient-phone"
                      placeholder="0812..."
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-[#FAD1DE]/80 focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 focus:border-[#FF85A2] transition-all duration-200"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="order-shipping-address"
                      className="block text-xs font-semibold mb-1 text-zinc-700"
                    >
                      Alamat Pengiriman
                    </label>
                    <input
                      id="order-shipping-address"
                      placeholder="Alamat lengkap + kode pos"
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-[#FAD1DE]/80 focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 focus:border-[#FF85A2] transition-all duration-200"
                    />
                  </div>
                </div>
              </div>

              {/* Blok 3: Kartu Ucapan & Request Khusus */}
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-5 shadow-sm border border-[#FAD1DE]/60 space-y-3.5">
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-[#FAD1DE]/80 focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 focus:border-[#FF85A2] transition-all duration-200"
                  />
                  <p className="text-[11px] text-zinc-600 text-right">
                    {wishCardText.length}/180 karakter (muat rapi di stiker termal)
                  </p>
                </div>

                <div className="text-sm">
                  <label
                    htmlFor="order-special-note"
                    className="block text-xs font-semibold mb-1 text-zinc-700"
                  >
                    Instruksi Khusus / Request Packing (Opsional)
                  </label>
                  <input
                    id="order-special-note"
                    placeholder="Misal: Request warna pita / tes lampu LED sebelum kirim"
                    value={specialNote}
                    onChange={(e) => setSpecialNote(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/90 border border-[#FAD1DE]/80 focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40 focus:border-[#FF85A2] transition-all duration-200"
                  />
                </div>
              </div>

              {/* Blok 4: Upload Screenshot Bukti Transfer */}
              <div className="bg-white/80 backdrop-blur-sm rounded-2xl p-5 shadow-sm border border-[#FAD1DE]/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-black uppercase tracking-wider text-zinc-700">
                    Screenshot Bukti Transfer (JPG / PNG / WebP, Maks 3 MB)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(paymentInfo);
                      setCopiedPayment(true);
                      setTimeout(() => setCopiedPayment(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF5F8] border border-[#FAD1DE] text-[11px] font-bold text-[#141414] hover:bg-[#FFEBF0]"
                  >
                    {copiedPayment ? (
                      <>
                        <Check className="w-3 h-3" /> Rekening Disalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Salin Info Rekening
                      </>
                    )}
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-[#FFF5F8]/90 border border-[#FAD1DE]/70 text-xs text-zinc-700 whitespace-pre-wrap leading-relaxed">
                  {paymentInfo}
                </div>

                {proofError && (
                  <p className="text-xs font-semibold text-red-600">{proofError}</p>
                )}

                {paymentProofUrl ? (
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FFF5F8] border border-[#FF85A2]/60">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={paymentProofUrl}
                      alt="Preview bukti transfer"
                      className="w-16 h-16 rounded-xl object-cover border border-[#FAD1DE] shrink-0"
                    />
                    <div className="flex-1 min-w-0 text-xs">
                      <p className="font-bold text-[#141414]">Bukti transfer siap dikirim</p>
                      <p className="text-zinc-500">
                        Menunggu verifikasi mutasi oleh Owner setelah submit.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPaymentProofUrl(null)}
                      aria-label="Hapus bukti transfer"
                      className="w-8 h-8 rounded-full bg-white border border-[#FAD1DE] flex items-center justify-center text-zinc-600 hover:text-red-600 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-[#FF85A2] bg-[#FFF5F8]/70 hover:bg-[#FFEBF0] cursor-pointer text-xs font-bold text-[#141414] transition">
                    <Upload className="w-4 h-4 text-[#D81B60]" />
                    <span>
                      {uploadingProof
                        ? "Mengunggah bukti transfer..."
                        : "Pilih Screenshot Bukti Transfer (Opsional / Langsung Bayar)"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingProof}
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        handleProofFileChange(f);
                        e.target.value = "";
                      }}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              {/* Total & Submit CTA */}
              <div className="bg-white rounded-3xl p-5 border-2 border-[#FFD6E5] shadow-soft-pink flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-[#8E2949]">Estimasi Total Tagihan</p>
                  <p className="tabular-nums text-2xl font-extrabold text-[#6D213C]">
                    {formatRupiah(totalPrice)}
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={submitting || uploadingProof || !selectedEdition}
                  className="cursor-pointer min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#8E2949] text-white border-2 border-[#8E2949] shadow-[0_3px_0_#FFD1E3] hover:bg-[#FF85A2] hover:text-[#4A1527] hover:border-[#FF85A2] font-bold text-sm active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-200 ease-silky disabled:opacity-50"
                >
                  <MessageCircle aria-hidden="true" className="w-4 h-4" />
                  {submitting ? "Memproses Pesanan..." : "Pesan & Lanjut WhatsApp"}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
