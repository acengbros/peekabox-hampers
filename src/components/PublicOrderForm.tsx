"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Gift, ShieldCheck, MessageCircle, Sparkles, CheckCircle2, Search } from "lucide-react";
import { formatRupiah } from "@/lib/bom";
import { BRAND_SLOGAN } from "@/lib/brand";

interface EditionPublicOption {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  selling_price: number;
  max_stock: number;
  item_names: string[];
}

interface Props {
  storeName: string;
  editions: EditionPublicOption[];
  initialSlug: string;
  outerBoxFee: number;
}

export default function PublicOrderForm({
  storeName,
  editions,
  initialSlug,
  outerBoxFee,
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
  const [submitted, setSubmitted] = useState<{
    order_number: string;
    total_price: number;
    whatsappUrl: string;
  } | null>(null);

  const selectedEdition = editions.find((e) => e.slug === selectedSlug) || initialEd;
  const totalPrice =
    (selectedEdition?.selling_price || 0) * quantity + (useOuterBox ? outerBoxFee * quantity : 0);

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
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membuat pesanan.");

      setSubmitted({
        order_number: data.order.order_number,
        total_price: data.order.total_price,
        whatsappUrl: data.whatsappUrl,
      });

      // Redirect otomatis ke WhatsApp Admin
      window.location.href = data.whatsappUrl;
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF5F8] py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Brand Banner */}
        <div className="bg-[#111111] text-white rounded-3xl p-6 sm:p-8 border border-zinc-800 shadow-lg relative overflow-hidden">
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FF85A2]/20 text-[#FFB6C1] border border-[#FF85A2]/40 mb-3">
                <Sparkles className="w-3.5 h-3.5" /> {BRAND_SLOGAN}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{storeName}</h1>
              <p className="text-xs sm:text-sm text-zinc-300 mt-1">
                Pilih edisi hampers favoritmu di {storeName}, tulis pesan kartu ucapan, dan lanjutkan konfirmasi ke WhatsApp Admin.
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-[#FF85A2] text-[#111111] flex items-center justify-center shrink-0">
              <Gift className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between text-xs">
            <span className="text-zinc-400">Sudah pernah memesan?</span>
            <Link
              href="/cek-pesanan"
              className="inline-flex items-center gap-1 font-bold text-[#FFB6C1] hover:underline"
            >
              <Search className="w-3.5 h-3.5" /> Cek Status Pesanan
            </Link>
          </div>
        </div>

        {submitted ? (
          <div className="bg-white rounded-3xl border border-[#FAD1DE] p-8 text-center space-y-4 shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-[#FFEBF0] text-[#18181B] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8 text-[#FF85A2]" />
            </div>
            <h2 className="text-xl font-extrabold text-[#18181B]">
              Pesanan {storeName} Berhasil Dicatat! ({submitted.order_number})
            </h2>
            <p className="text-sm text-zinc-600">
              Terima kasih sudah memesan di <strong>{storeName}</strong> ({BRAND_SLOGAN}). Total tagihan Anda sebesar{" "}
              <strong>{formatRupiah(submitted.total_price)}</strong>. Jika WhatsApp belum terbuka otomatis, klik tombol di bawah ini:
            </p>
            <a
              href={submitted.whatsappUrl}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#18181B] text-[#FFB6C1] font-bold text-sm hover:bg-black transition"
            >
              <MessageCircle className="w-4 h-4" />
              Lanjut ke WhatsApp Admin
            </a>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl border border-[#FAD1DE] p-5 sm:p-7 space-y-5 shadow-xs"
          >
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
                {errorMsg}
              </div>
            )}

            {/* Pilih Edisi */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
                1. Pilih Edisi Hampers
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {editions.map((ed) => {
                  const active = ed.slug === selectedSlug;
                  return (
                    <button
                      key={ed.id}
                      type="button"
                      onClick={() => setSelectedSlug(ed.slug)}
                      className={`text-left rounded-2xl border overflow-hidden transition ${
                        active
                          ? "bg-[#FFEBF0] border-[#18181B] ring-2 ring-[#18181B]"
                          : "bg-[#FFF5F8] border-[#FAD1DE] hover:border-[#FF85A2]"
                      }`}
                    >
                      {ed.image_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ed.image_url}
                          alt={ed.name}
                          className="w-full h-32 object-cover border-b border-[#FAD1DE]"
                        />
                      )}
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-extrabold text-sm text-[#18181B]">{ed.name}</p>
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#18181B] text-[#FFB6C1]">
                            {formatRupiah(ed.selling_price)}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600 mt-1 line-clamp-2">
                          {ed.description || ed.item_names.join(", ")}
                        </p>
                        <p className="text-[11px] font-semibold text-zinc-500 mt-2">
                          Tersedia: {ed.max_stock} paket
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedEdition && (
              <div className="p-3.5 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs text-zinc-700">
                <strong>Isi {selectedEdition.name}:</strong>{" "}
                {selectedEdition.item_names.join(" • ")}
              </div>
            )}

            {/* Qty & Kardus Pelapis Luar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
              <div className="p-3.5 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE]">
                <label className="block text-xs font-bold text-zinc-600 mb-1">Jumlah Paket</label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, selectedEdition?.max_stock || 10)}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#FAD1DE] font-bold text-sm"
                />
              </div>

              <label className="sm:col-span-2 flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFEBF0] border border-[#FAD1DE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={useOuterBox}
                  onChange={(e) => setUseOuterBox(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-[#18181B]"
                />
                <div className="text-xs">
                  <p className="font-extrabold text-[#18181B] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#FF85A2]" />
                    Tambah Kardus Pelapis Luar (+{formatRupiah(outerBoxFee)}/paket)
                  </p>
                  <p className="text-zinc-600 mt-0.5">
                    Sangat disarankan untuk pengiriman luar kota agar box hampers tetap mulus & aman dari penyok.
                  </p>
                </div>
              </label>
            </div>

            {/* Data Pengirim & Penerima */}
            <div className="space-y-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
                2. Detail Pengirim, Penerima & Kartu Ucapan
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Nama Pengirim (From) *
                  </label>
                  <input
                    required
                    placeholder="Contoh: Nadia"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#FAD1DE] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Nama Penerima (To) *
                  </label>
                  <input
                    required
                    placeholder="Contoh: Clarissa"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#FAD1DE] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <label className="block text-xs font-semibold mb-1">No. HP Penerima / WA</label>
                  <input
                    placeholder="0812..."
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Alamat Pengiriman</label>
                  <input
                    placeholder="Alamat lengkap + kode pos"
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              </div>

              <div className="text-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold">
                    Isi Pesan Wish Card (Kartu Ucapan)
                  </label>
                  <button
                    type="button"
                    onClick={() => setAiOpen(!aiOpen)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE] border border-[#FF85A2] text-[11px] font-bold text-[#18181B] transition"
                  >
                    <Sparkles className="w-3 h-3 text-[#FF85A2]" />
                    Bantu Tulis Ucapan ✨
                  </button>
                </div>

                {aiOpen && (
                  <div className="p-3.5 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {["Ulang Tahun", "Wisuda", "Semangat", "Romantis", "Umum"].map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setAiTheme(t)}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition ${
                            aiTheme === t
                              ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
                              : "bg-white text-zinc-700 border-[#FAD1DE]"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={generateWishOptions}
                        className="ml-auto px-3 py-1.5 rounded-xl bg-[#FF85A2] text-[#111111] text-[11px] font-extrabold hover:bg-[#F48FB1]"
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
                            className="w-full text-left p-2.5 rounded-xl bg-white border border-[#FAD1DE] hover:border-[#18181B] text-xs text-[#18181B] transition"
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
                  rows={3}
                  maxLength={180}
                  placeholder="Tulis ucapan spesial Anda di sini (maks 180 karakter)..."
                  value={wishCardText}
                  onChange={(e) => setWishCardText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#FAD1DE] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
                />
                <p className="text-[11px] text-zinc-400 text-right">
                  {wishCardText.length}/180 karakter (muat rapi di stiker termal)
                </p>
              </div>

              <div className="text-sm">
                <label className="block text-xs font-semibold mb-1">
                  Instruksi Khusus / Request Packing (Opsional)
                </label>
                <input
                  placeholder="Misal: Request warna pita / tes lampu LED sebelum kirim"
                  value={specialNote}
                  onChange={(e) => setSpecialNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#FAD1DE] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
                />
              </div>
            </div>

            {/* Total & Submit CTA */}
            <div className="pt-4 border-t border-[#FAD1DE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-zinc-500 font-medium">Estimasi Total Tagihan</p>
                <p className="text-2xl font-extrabold text-[#18181B]">
                  {formatRupiah(totalPrice)}
                </p>
              </div>
              <button
                type="submit"
                disabled={submitting || !selectedEdition}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#18181B] text-[#FFB6C1] font-extrabold text-sm hover:bg-black transition shadow-md disabled:opacity-50"
              >
                <MessageCircle className="w-4 h-4" />
                {submitting ? "Memproses Pesanan..." : "Pesan & Lanjut ke WhatsApp"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
