"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BRAND_SLOGAN } from "@/lib/brand";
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
} from "lucide-react";

export interface TrackOrderDTO {
  id: string;
  order_number: string;
  status: string;
  edition_name_snapshot: string;
  quantity: number;
  use_outer_box: boolean;
  sender_name: string;
  recipient_name: string;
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
  initialQuery = "",
  initialOrders = [],
}: {
  storeName: string;
  initialQuery?: string;
  initialOrders?: TrackOrderDTO[];
}) {
  const [query, setQuery] = useState(initialQuery);
  const [orders, setOrders] = useState<TrackOrderDTO[]>(initialOrders);
  const [searched, setSearched] = useState(Boolean(initialQuery.trim()));
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function runSearch(q: string) {
    if (!q.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch(`/api/public-track?q=${encodeURIComponent(q.trim())}`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runSearch(query);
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
            {BRAND_SLOGAN} — Masukkan{" "}
            <strong className="text-white">Nomor Order</strong> (misal: SHP-261211-001) atau{" "}
            <strong className="text-white">Nomor WhatsApp</strong> penerima.
          </p>
        </div>

        {/* Search Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white/95 rounded-3xl border-2 border-[#FFD1E3] p-4 flex flex-col sm:flex-row gap-3 shadow-soft-pink"
        >
          <div className="relative flex-1">
            <label htmlFor="track-order-query" className="sr-only">
              Nomor Order atau Nomor WhatsApp
            </label>
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-[#8E2949] absolute left-4 top-1/2 -translate-y-1/2"
            />
            <input
              id="track-order-query"
              required
              placeholder="Contoh: SHP-261211-001 atau 0812..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFF6F9] border-2 border-[#FFD6E5] text-sm text-[#5E2338] focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/45 focus:border-[#FF85A2] transition-all duration-200"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer min-h-[44px] px-6 py-3 rounded-full bg-[#8E2949] text-white border-2 border-[#8E2949] shadow-[0_3px_0_#FFD1E3] hover:bg-[#FF85A2] hover:text-[#4A1527] hover:border-[#FF85A2] font-bold text-sm active:translate-y-0.5 active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-200 ease-silky disabled:opacity-50"
          >
            {loading ? "Mencari..." : "Cek Status"}
          </button>
        </form>

        {/* Results */}
        {searched && !loading && orders.length === 0 && (
          <div className="bg-white/85 backdrop-blur-sm rounded-3xl border border-[#FAD1DE]/70 p-8 text-center space-y-2 shadow-sm animate-peekaboox-fade-in">
            <Package className="w-10 h-10 text-[#FF85A2] mx-auto" />
            <h2 className="text-base font-extrabold">Pesanan Tidak Ditemukan</h2>
            <p className="text-xs text-zinc-500">
              Pastikan Nomor Order atau Nomor WhatsApp yang dimasukkan sudah sesuai.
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
                      <strong>From:</strong> {order.sender_name} → <strong>To:</strong>{" "}
                      {order.recipient_name}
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

        <footer className="pt-4 border-t border-[#FAD1DE] text-center text-xs text-zinc-500">
          &copy; {new Date().getFullYear()} <strong className="text-[#18181B]">{storeName}</strong> —{" "}
          {BRAND_SLOGAN}
        </footer>
      </div>
    </div>
  );
}
