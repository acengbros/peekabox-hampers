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
    <div className="min-h-screen bg-[#FFF5F8] text-[#18181B] py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#FAD1DE] text-xs font-bold hover:bg-[#FFEBF0] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Katalog
          </Link>
        </div>

        {/* Header */}
        <div className="bg-[#111111] text-white rounded-3xl p-6 sm:p-8 border border-zinc-800 shadow-lg">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FF85A2]/20 text-[#FFB6C1] border border-[#FF85A2]/40 mb-3">
            <Sparkles className="w-3.5 h-3.5" /> Lacak Pesanan • {storeName}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Cek Status Pesanan Hampers
          </h1>
          <p className="text-xs sm:text-sm text-zinc-300 mt-1">
            {BRAND_SLOGAN} — Masukkan <strong>Nomor Order</strong> (misal: SHP-261211-001) atau{" "}
            <strong>Nomor WhatsApp</strong> penerima.
          </p>
        </div>

        {/* Search Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-3xl border border-[#FAD1DE] p-4 sm:p-5 flex flex-col sm:flex-row gap-3 shadow-xs"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              required
              placeholder="Contoh: SHP-261211-001 atau 0812..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-2xl bg-[#18181B] text-[#FFB6C1] font-extrabold text-sm hover:bg-black transition disabled:opacity-50"
          >
            {loading ? "Mencari..." : "Cek Status"}
          </button>
        </form>

        {/* Results */}
        {searched && !loading && orders.length === 0 && (
          <div className="bg-white rounded-3xl border border-[#FAD1DE] p-8 text-center space-y-2">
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
                className="bg-white rounded-3xl border border-[#FAD1DE] p-5 sm:p-6 space-y-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#FAD1DE]/70">
                  <div>
                    <p className="text-xs font-bold text-zinc-500">
                      Order: <span className="text-[#18181B]">{order.order_number}</span>
                    </p>
                    <h2 className="text-lg font-extrabold text-[#18181B] mt-0.5">
                      {order.edition_name_snapshot} × {order.quantity}
                    </h2>
                    <p className="text-xs text-zinc-600 mt-1">
                      <strong>From:</strong> {order.sender_name} → <strong>To:</strong>{" "}
                      {order.recipient_name}
                    </p>
                  </div>

                  {order.deadline_at && (
                    <span className="px-3 py-1 rounded-xl bg-[#FFEBF0] border border-[#FAD1DE] text-xs font-bold text-[#18181B]">
                      Target Kirim: {new Date(order.deadline_at).toLocaleDateString("id-ID")}
                    </span>
                  )}
                </div>

                {/* Progress Timeline */}
                {isCancelledOrReturned ? (
                  <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center gap-3 text-red-800 text-sm font-bold">
                    <XCircle className="w-5 h-5 shrink-0" />
                    <span>
                      Status Pesanan:{" "}
                      {order.status === "RETURNED" ? "Diretur" : "Dibatalkan"}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {TIMELINE_STEPS.map((step, idx) => {
                      const done = idx <= currentIdx;
                      const isCurrent = idx === currentIdx;
                      const Icon = step.icon;
                      return (
                        <div
                          key={step.key}
                          className={`flex items-center gap-3 p-3 rounded-2xl border transition ${
                            isCurrent
                              ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
                              : done
                                ? "bg-[#FFEBF0] text-[#18181B] border-[#FAD1DE]"
                                : "bg-[#FFF5F8]/60 text-zinc-400 border-[#FAD1DE]/50"
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                              isCurrent
                                ? "bg-[#FF85A2] text-[#111111]"
                                : done
                                  ? "bg-white text-[#18181B]"
                                  : "bg-white/70 text-zinc-400"
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="flex-1">
                            <p className="text-xs sm:text-sm font-extrabold">{step.label}</p>
                          </div>
                          {done && (
                            <span className="text-[11px] font-bold">
                              {isCurrent ? "Saat Ini" : "Selesai"}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Resi Pengiriman */}
                <div className="p-4 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] flex flex-wrap items-center justify-between gap-3">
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
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-bold hover:bg-black"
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
