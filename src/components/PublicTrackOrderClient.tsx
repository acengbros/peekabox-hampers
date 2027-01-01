"use client";

import React, { useState } from "react";
import Link from "next/link";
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
import {
  Search,
  Package,
  Copy,
  Check,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Clock,
  Truck,
  Wrench,
  XCircle,
  ShieldCheck,
} from "lucide-react";

export interface TrackOrderDTO {
  id: string;
  order_number: string;
  status: string;
  edition_name_snapshot: string;
  quantity: number;
  use_outer_box: boolean;
  sender_label: string;
  recipient_label: string;
  courier: string | null;
  tracking_number: string | null;
  deadline_at: string | null;
  created_at: string;
  assembled_at: string | null;
  claimed_at: string | null;
  packed_at: string | null;
  shipped_at: string | null;
}

const TIMELINE_STEPS = [
  { key: "PENDING_PAYMENT", label: "Menunggu Pembayaran", icon: Clock },
  { key: "NEED_ASSEMBLY", label: "Antrean Perakitan", icon: Package },
  { key: "IN_PROGRESS", label: "Sedang Dipacking", icon: Wrench },
  { key: "READY_TO_SHIP", label: "Siap Dikirim", icon: CheckCircle2 },
  { key: "SHIPPED", label: "Terkirim", icon: Truck },
];

const STEP_INDEX: Record<string, number> = {
  PENDING_PAYMENT: 0,
  NEED_ASSEMBLY: 1,
  IN_PROGRESS: 2,
  READY_TO_SHIP: 3,
  SHIPPED: 4,
};

export default function PublicTrackOrderClient({
  storeName,
}: {
  storeName: string;
}) {
  const [orderNumber, setOrderNumber] = useState("");
  const [last4, setLast4] = useState("");
  const [orders, setOrders] = useState<TrackOrderDTO[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanOrder = orderNumber.trim();
    const cleanLast4 = last4.replace(/[^\d]/g, "").slice(0, 4);

    if (cleanOrder.length < 4) {
      setErrorMsg("Masukkan Nomor Order yang valid (minimal 4 karakter).");
      return;
    }
    if (!/^\d{4}$/.test(cleanLast4)) {
      setErrorMsg("Masukkan tepat 4 digit terakhir No. WhatsApp penerima.");
      return;
    }

    setLoading(true);
    setSearched(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/public-track?order=${encodeURIComponent(cleanOrder)}&last4=${encodeURIComponent(cleanLast4)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setOrders([]);
        setErrorMsg(data.error || "Gagal memeriksa status pesanan.");
        return;
      }
      setOrders(data.orders || []);
    } catch {
      setErrorMsg("Gagal terhubung ke server. Coba lagi sebentar.");
    } finally {
      setLoading(false);
    }
  }

  function copyResi(id: string, resi: string) {
    navigator.clipboard.writeText(resi);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="min-h-screen bg-kawaii-blush text-[#5E2338] py-8 sm:py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border-2 border-[#FFD1E3] shadow-[0_2px_0_#FFE4EE] text-xs font-bold text-[#8E2949] hover:bg-[#FFEBF2] transition-colors"
          >
            <ArrowLeft aria-hidden="true" className="w-3.5 h-3.5" /> Kembali ke Katalog
          </Link>
          <span className="font-display text-base font-semibold text-[#8E2949]">{storeName}</span>
        </div>

        {/* Header Kawaii Berry */}
        <div className="bg-gradient-to-br from-[#8E2949] to-[#681C35] text-white rounded-3xl p-6 sm:p-8 border-[3px] border-white ring-2 ring-[#FFC2D4] shadow-soft-pink">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-white/15 text-[#FFE0EC] border border-white/25 mb-3">
            <Sparkles aria-hidden="true" className="w-3.5 h-3.5" /> Lacak Pesanan • {storeName}
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">
            Cek Status Pesanan
          </h1>
          <p className="text-xs sm:text-sm text-[#FFEBF2] mt-2 leading-relaxed">
            {BRAND_SLOGAN} — Untuk menjaga privasi, masukkan{" "}
            <strong className="text-white">Nomor Order</strong> dan{" "}
            <strong className="text-white">4 digit terakhir No. WhatsApp</strong> penerima.
          </p>
        </div>

        {/* Search Form */}
        <form
          noValidate
          onSubmit={handleSubmit}
          className="bg-white/95 rounded-3xl border-2 border-[#FFD1E3] p-4 sm:p-5 space-y-3 shadow-soft-pink"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="track-order-number"
                className="block text-xs font-bold text-[#6D213C] mb-1"
              >
                Nomor Order *
              </label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="w-4 h-4 text-[#8E2949] absolute left-3.5 top-1/2 -translate-y-1/2"
                />
                <input
                  id="track-order-number"
                  required
                  placeholder="Contoh: WEB-270101-1234"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#FFF6F9] border-2 border-[#DFA8BA] text-sm text-[#5E2338] focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/45 focus:border-[#8E2949] transition-all duration-200"
                />
              </div>
              <p className="mt-1 text-[11px] font-medium text-[#7D4459]">
                Format order web: <span className="font-bold">WEB-YYMMDD-XXXX</span> (contoh:{" "}
                <span className="font-bold">WEB-270101-1234</span>)
              </p>
            </div>

            <div>
              <label
                htmlFor="track-order-last4"
                className="block text-xs font-bold text-[#6D213C] mb-1"
              >
                4 Digit Terakhir WA *
              </label>
              <input
                id="track-order-last4"
                required
                inputMode="numeric"
                maxLength={4}
                placeholder="Misal: 5028"
                value={last4}
                onChange={(e) => setLast4(e.target.value.replace(/[^\d]/g, "").slice(0, 4))}
                className="w-full px-4 py-2.5 rounded-2xl bg-[#FFF6F9] border-2 border-[#DFA8BA] text-sm font-bold tabular-nums text-[#5E2338] focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/45 focus:border-[#8E2949] transition-all duration-200"
              />
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#7D4459]">
              <ShieldCheck aria-hidden="true" className="w-3.5 h-3.5 text-[#8E2949] shrink-0" />
              Data penerima disamarkan untuk menjaga privasi.
            </p>
            <button
              type="submit"
              disabled={loading}
              className="cursor-pointer min-h-[44px] px-6 py-2.5 rounded-full bg-[#8E2949] text-white border-2 border-[#8E2949] shadow-[0_3px_0_#FFD1E3] hover:bg-[#FF85A2] hover:text-[#4A1527] hover:border-[#FF85A2] font-bold text-sm active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-200 ease-silky disabled:opacity-50"
            >
              {loading ? "Memverifikasi..." : "Cek Status"}
            </button>
          </div>
        </form>

        {/* Results */}
        {searched && !loading && !errorMsg && orders.length === 0 && (
          <div className="bg-white/85 backdrop-blur-sm rounded-3xl border border-[#FAD1DE]/70 p-8 text-center space-y-2 shadow-sm animate-peekaboox-fade-in">
            <Package className="w-10 h-10 text-[#FF85A2] mx-auto" />
            <h2 className="text-base font-extrabold">Pesanan Tidak Ditemukan</h2>
            <p className="text-xs text-zinc-500">
              Pastikan Nomor Order dan 4 digit terakhir No. WhatsApp penerima sudah sesuai.
            </p>
          </div>
        )}

        <div className="space-y-4">
          {orders.map((order) => {
            const isCancelledOrReturned =
              order.status === "CANCELLED" || order.status === "RETURNED";
            const currentIdx = STEP_INDEX[order.status] ?? 0;

            return (
              <div
                key={order.id}
                className="bg-white/95 rounded-3xl border-2 border-[#FFD1E3] p-5 sm:p-6 space-y-5 shadow-soft-pink animate-peekaboox-fade-in"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#FFE0EB]">
                  <div>
                    <p className="text-xs font-bold text-[#8E2949]">
                      Order:{" "}
                      <span className="text-[#6D213C] font-extrabold">{order.order_number}</span>
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-[#6D213C] mt-0.5">
                      {order.edition_name_snapshot} × {order.quantity}
                    </h2>
                    <p className="text-xs text-[#7D4459] mt-1">
                      <strong>From:</strong> {order.sender_label} &rarr; <strong>To:</strong>{" "}
                      {order.recipient_label}
                    </p>
                  </div>

                  {order.deadline_at && (
                    <span className="px-3 py-1 rounded-full bg-[#FFEBF2] border border-[#FFC2D4] text-xs font-bold text-[#8E2949]">
                      Target: {new Date(order.deadline_at).toLocaleDateString("id-ID")}
                    </span>
                  )}
                </div>

                {/* Progress Timeline */}
                {isCancelledOrReturned ? (
                  <div className="p-4 rounded-2xl bg-red-50/90 border border-red-200 flex items-center gap-3 text-red-800 text-sm font-bold">
                    <XCircle className="w-5 h-5 shrink-0" />
                    <span>
                      Status Pesanan:{" "}
                      {order.status === "RETURNED" ? "Diretur" : "Dibatalkan"}
                    </span>
                  </div>
                ) : (
                  <div>
                    {TIMELINE_STEPS.map((step, idx) => {
                      const done = idx <= currentIdx;
                      const isCurrent = idx === currentIdx;
                      const isLast = idx === TIMELINE_STEPS.length - 1;
                      const Icon = step.icon;
                      return (
                        <div
                          key={step.key}
                          style={{ animationDelay: `${idx * 70}ms` }}
                          className="animate-peekaboox-stagger flex items-stretch gap-3"
                        >
                          {/* Vertical connector & round icon */}
                          <div className="flex flex-col items-center shrink-0">
                            <div className="relative flex items-center justify-center">
                              {isCurrent && (
                                <span
                                  aria-hidden="true"
                                  className="animate-peekaboox-pulse-ring pointer-events-none absolute inset-0 rounded-full bg-[#FF85A2]/55"
                                />
                              )}
                              <div
                                className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300 ease-silky ${
                                  isCurrent
                                    ? "bg-[#FF85A2] text-[#141414] ring-4 ring-[#FF85A2]/25 shadow-[0_0_18px_rgba(255,133,162,0.55)]"
                                    : done
                                      ? "bg-[#FFEBF0] text-[#18181B] border border-[#FF85A2]/50"
                                      : "bg-white/80 text-zinc-400 border border-[#FAD1DE]/60"
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                            </div>
                            {!isLast && (
                              <div
                                aria-hidden
                                className={`w-0.5 flex-1 my-1 rounded-full transition-colors duration-300 ${
                                  idx < currentIdx ? "bg-[#FF85A2]" : "bg-[#FAD1DE]/60"
                                }`}
                              />
                            )}
                          </div>

                          {/* Step Pill */}
                          <div className={`flex-1 ${isLast ? "" : "pb-2.5"}`}>
                            <div
                              className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl border transition-all duration-300 ease-silky ${
                                isCurrent
                                  ? "bg-[#141414] text-[#FFB6C1] border-[#FF85A2]/40 shadow-[0_0_24px_rgba(255,133,162,0.32)]"
                                  : done
                                    ? "bg-[#FFEBF0]/75 text-[#18181B] border-[#FAD1DE]/70"
                                    : "bg-[#FFF5F8]/60 text-zinc-400 border-[#FAD1DE]/45"
                              }`}
                            >
                              <p className="text-xs sm:text-sm font-extrabold">{step.label}</p>
                              {done && (
                                <span
                                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                    isCurrent
                                      ? "bg-[#FF85A2]/20 text-[#FFB6C1]"
                                      : "bg-white/80 text-[#18181B]"
                                  }`}
                                >
                                  {isCurrent ? "Saat Ini" : "Selesai"}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Resi Pengiriman */}
                <div className="p-4 rounded-2xl bg-[#FFF5F8]/85 border border-[#FAD1DE]/70 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-zinc-500">
                      Ekspedisi &amp; Nomor Resi
                    </p>
                    <p className="text-sm font-extrabold text-[#18181B] mt-0.5">
                      {order.courier || "Belum ditentukan"}{" "}
                      {order.tracking_number ? `• ${order.tracking_number}` : "• Resi belum keluar"}
                    </p>
                  </div>
                  {order.tracking_number && (
                    <button
                      type="button"
                      onClick={() => copyResi(order.id, order.tracking_number!)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141414] text-[#FFB6C1] text-xs font-bold hover:bg-[#FF85A2] hover:text-[#141414] active:scale-95 transition-all duration-200 ease-silky"
                    >
                      {copiedId === order.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Resi Disalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Salin Resi
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <footer className="pt-4 border-t border-[#FAD1DE] text-center text-xs text-[#7D4459] space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <a href={STORE_WA_URL} target="_blank" rel="noopener noreferrer" className="font-semibold hover:text-[#8E2949] hover:underline">
              WA {STORE_WA_DISPLAY}
            </a>
            <a href={STORE_INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="font-semibold hover:text-[#8E2949] hover:underline">
              IG {STORE_INSTAGRAM_HANDLE}
            </a>
            <a href={STORE_TIKTOK_URL} target="_blank" rel="noopener noreferrer" className="font-semibold hover:text-[#8E2949] hover:underline">
              TikTok {STORE_TIKTOK_HANDLE}
            </a>
            <a href={STORE_EMAIL_URL} className="font-semibold hover:text-[#8E2949] hover:underline">
              {STORE_EMAIL}
            </a>
          </div>
          <p className="text-zinc-500">
            &copy; {new Date().getFullYear()} <strong className="text-[#18181B]">{storeName}</strong> —{" "}
            {BRAND_SLOGAN}
          </p>
        </footer>
      </div>
    </div>
  );
}
