"use client";

import React, { useState } from "react";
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
    <div className="min-h-screen lg:grid lg:grid-cols-2 bg-[#FDF8F6] text-[#18181B]">
      {/* ================================================================ */}
      {/* PANEL KANAN (50% Desktop / Atas di HP): VIDEO UNBOXING / PREVIEW */}
      {/* ================================================================ */}
      <aside className="order-1 lg:order-2 relative lg:sticky lg:top-0 lg:h-screen bg-[#F5E6EC] border-b lg:border-b-0 lg:border-l border-[#18181B]/12 flex flex-col items-center justify-center p-6 sm:p-10 overflow-hidden">
        {/* Tombol Bulat Kembali di Pojok Kanan Atas */}
        <Link
          href="/"
          title="Kembali ke Katalog"
          aria-label="Kembali ke Katalog"
          className="cursor-pointer absolute top-5 right-5 z-20 w-11 h-11 rounded-full border border-[#18181B]/20 bg-[#FDF8F6]/90 backdrop-blur-sm text-[#18181B] hover:bg-[#18181B] hover:text-[#FFF5F8] hover:scale-105 active:scale-95 flex items-center justify-center transition-all duration-300 ease-silky"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>

        {/* Dekorasi label editorial */}
        <div className="mb-4 flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#18181B] text-[#FFF5F8] font-mono text-[10px] uppercase tracking-[0.18em]">
            {selectedEdition?.video_url ? (
              <>
                <Play className="w-3 h-3 fill-[#FF85A2] text-[#FF85A2]" /> Video Unboxing
              </>
            ) : (
              <>
                <Sparkles className="w-3 h-3 text-[#FF85A2]" /> Curated Gift Showcase
              </>
            )}
          </span>
        </div>

        {/* Bingkai Vertikal Editorial (Aspect-[4/5] Ala John Choc) */}
        <div className="w-full max-w-[340px] sm:max-w-[380px] aspect-[4/5] rounded-[10px] border border-[#18181B]/15 bg-[#FAF3E0] shadow-soft-elevated overflow-hidden relative">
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
            <div className="w-full h-full bg-gradient-to-b from-[#FFF5F8] to-[#FAF3E0] flex flex-col items-center justify-center p-6 text-center gap-3">
              <div className="w-16 h-16 rounded-full border border-[#18181B]/20 bg-[#18181B] text-[#FF85A2] flex items-center justify-center">
                <Gift className="w-7 h-7" />
              </div>
              <p className="font-serif italic text-2xl font-medium text-[#18181B]">
                {selectedEdition?.name}
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#18181B]/60">
                {BRAND_SLOGAN}
              </p>
            </div>
          )}

          {/* Overlay caption bawah di bingkai */}
          <div className="absolute bottom-3 left-3 right-3 px-4 py-2.5 rounded-[8px] bg-[#FDF8F6]/92 backdrop-blur-md border border-[#18181B]/12 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#18181B]/55">
                {storeName}
              </p>
              <p className="font-serif italic text-sm font-medium truncate text-[#18181B]">
                {selectedEdition?.name}
              </p>
            </div>
            <span className="font-mono tabular-nums px-2.5 py-1 rounded-full bg-[#18181B] text-[#FFB6C1] text-[11px] font-semibold shrink-0">
              {formatRupiah(selectedEdition?.selling_price || 0)}
            </span>
          </div>
        </div>

        <p className="mt-4 text-xs font-serif italic text-[#18181B]/75 text-center">
          &ldquo;{BRAND_SLOGAN}&rdquo;
        </p>
      </aside>

      {/* ================================================================ */}
      {/* PANEL KIRI (50% Desktop / Bawah di HP): DETAIL + FORM PEMESANAN  */}
      {/* ================================================================ */}
      <section className="order-2 lg:order-1 bg-[#FDF8F6] px-5 py-7 sm:px-10 sm:py-10">
        <div className="max-w-xl mx-auto space-y-6">
          {/* Header PeekaBoox (Clean Hairline Style) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#18181B]/14">
            <Link href="/" className="flex items-center group" aria-label={storeName}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/logo-text-only.png"
                alt={storeName}
                className="h-10 sm:h-12 w-auto object-contain group-hover:opacity-85 transition-opacity duration-300"
              />
            </Link>

            <div className="flex items-center gap-4">
              <Link
                href="/"
                className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#18181B]/70 hover:text-[#18181B] transition-colors"
              >
                Katalog
              </Link>
              <Link
                href="/cek-pesanan"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#18181B]/20 bg-white/80 font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#18181B] hover:bg-[#18181B] hover:text-[#FFF5F8] transition-all duration-300 ease-silky"
              >
                <Search className="w-3 h-3 text-[#FF85A2]" /> Cek Pesanan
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
                    className={`cursor-pointer px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all duration-200 ease-silky ${
                      active
                        ? "bg-[#18181B] text-[#FFF5F8] border-[#18181B]"
                        : "bg-white/70 text-[#18181B] border-[#18181B]/15 hover:border-[#FF85A2] hover:bg-[#FFF5F8]"
                    }`}
                  >
                    {ed.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* Judul Edisi Serif Editorial, Harga Monospace & Rincian Isi */}
          {selectedEdition && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#18181B]/14">
                <div className="space-y-1.5">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full font-mono text-[10px] uppercase tracking-[0.14em] font-semibold ${
                      selectedEdition.max_stock > 0
                        ? "bg-[#FF85A2] text-[#18181B]"
                        : "bg-[#18181B] text-[#FFB6C1]"
                    }`}
                  >
                    {selectedEdition.max_stock > 0
                      ? `Tersedia • ${selectedEdition.max_stock} Paket`
                      : "Pre-Order"}
                  </span>
                  <h1 className="font-serif italic text-3xl sm:text-4xl font-semibold tracking-tight text-[#18181B]">
                    {selectedEdition.name}
                  </h1>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#18181B]/55">
                    Harga Paket
                  </p>
                  <p className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#D81B60]">
                    {formatRupiah(selectedEdition.selling_price)}
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#18181B]/75 leading-relaxed">
                {selectedEdition.description ||
                  `Paket hampers spesial kurasi ${storeName} lengkap dengan packaging manis dan kartu ucapan personal untuk orang tersayang.`}
              </p>

              {/* Rincian Isi Hampers dengan Hairline Dividers */}
              <div className="bg-white/80 rounded-2xl p-5 border border-[#18181B]/12 space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#18181B]/65 flex items-center gap-1.5">
                  <PackageCheck className="w-3.5 h-3.5 text-[#FF85A2]" />
                  Komposisi Dalam Paket
                </p>
                <div className="divide-y divide-[#18181B]/10">
                  {displayItems.map((item, idx) => (
                    <div
                      key={`${item.name}-${idx}`}
                      className="py-2 flex items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <span className="font-medium text-[#18181B]">{item.name}</span>
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-[#18181B]/65 shrink-0">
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
            <div className="bg-white/90 backdrop-blur-md rounded-3xl border border-[#FAD1DE]/80 p-6 sm:p-7 text-center space-y-4 shadow-soft-pink animate-peekaboox-modal">
              <div className="w-14 h-14 rounded-2xl bg-[#FFEBF0] text-[#141414] flex items-center justify-center mx-auto shadow-xs">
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
                              className="w-full text-left p-2.5 rounded-xl bg-white border border-[#FAD1DE]/80 hover:border-[#FF85A2] text-xs text-[#141414] transition-all duration-200"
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
              <div className="bg-white/90 rounded-2xl p-5 border border-[#18181B]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#18181B]/75">
                    Estimasi Total Tagihan
                  </p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#18181B]">
                    {formatRupiah(totalPrice)}
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={submitting || uploadingProof || !selectedEdition}
                  className="cursor-pointer inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#18181B] text-[#FFF5F8] hover:bg-[#FF85A2] hover:text-[#18181B] font-semibold text-xs sm:text-sm uppercase tracking-[0.12em] active:scale-[0.98] transition-all duration-300 ease-silky disabled:opacity-50"
                >
                  <MessageCircle className="w-4 h-4" />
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
