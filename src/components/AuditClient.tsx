"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  History,
  Wallet,
  Search,
  RotateCcw,
  PackageCheck,
  Users,
  Filter,
  Download,
  Trophy,
  Hourglass,
} from "lucide-react";
import { formatQty, formatRupiah } from "@/lib/bom";
import { downloadCsv } from "@/lib/csv";
import FinanceClient from "./FinanceClient";

export interface StockOutLogDTO {
  id: string;
  order_number: string;
  edition_name_snapshot: string;
  quantity: number;
  use_outer_box: boolean;
  packed_by_name: string;
  packed_at: string;
  items: {
    id: string;
    sku_code: string;
    material_name: string;
    unit: string;
    qty_out: number;
  }[];
}

export interface TopEditionPerf {
  id: string;
  name: string;
  unitsSold: number;
  revenue: number;
  estimatedMargin: number;
}

export interface SlowMovingMaterialDTO {
  id: string;
  sku_code: string;
  name: string;
  category: string;
  current_stock: number;
  unit: string;
  stockValue: number;
  qtyOut30d: number;
}

interface Props {
  initialTab?: "AUDIT" | "FINANCE";
  initialLogs: StockOutLogDTO[];
  packerNames: string[];
  analyticsProps?: {
    topEditions: TopEditionPerf[];
    slowMovingMaterials: SlowMovingMaterialDTO[];
  };
  financeProps: React.ComponentProps<typeof FinanceClient>;
}

export default function AuditClient({
  initialTab = "AUDIT",
  initialLogs,
  packerNames,
  analyticsProps,
  financeProps,
}: Props) {
  const [tab, setTab] = useState<"AUDIT" | "FINANCE">(initialTab);
  const [logs, setLogs] = useState<StockOutLogDTO[]>(initialLogs);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [materialFilter, setMaterialFilter] = useState("");
  const [packerFilter, setPackerFilter] = useState("");
  const [loading, setLoading] = useState(false);

  async function applyFilters(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
      if (materialFilter.trim()) qs.set("material", materialFilter.trim());
      if (packerFilter.trim()) qs.set("packer", packerFilter.trim());
      const res = await fetch(`/api/stock-out-logs?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs);
      }
    } finally {
      setLoading(false);
    }
  }

  async function resetFilters() {
    setFromDate("");
    setToDate("");
    setMaterialFilter("");
    setPackerFilter("");
    setLoading(true);
    try {
      const res = await fetch("/api/stock-out-logs");
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-2 rounded-2xl border border-[#FAD1DE]">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab("AUDIT")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition ${
              tab === "AUDIT"
                ? "bg-[#18181B] text-[#FFB6C1]"
                : "text-zinc-600 hover:bg-[#FFEBF0]"
            }`}
          >
            <History className="w-4 h-4" />
            Catatan Barang Keluar ({logs.length})
          </button>
          <button
            onClick={() => setTab("FINANCE")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition ${
              tab === "FINANCE"
                ? "bg-[#18181B] text-[#FFB6C1]"
                : "text-zinc-600 hover:bg-[#FFEBF0]"
            }`}
          >
            <Wallet className="w-4 h-4" />
            Omzet, HPP & Pengaturan
          </button>
        </div>
        <Link
          href="/users"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE] text-xs font-bold text-[#18181B]"
        >
          <Users className="w-4 h-4" />
          Kelola Akun Tim Packing
        </Link>
      </div>

      {/* Panel Performa Edisi & Bahan Slow-Moving */}
      {analyticsProps && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#FF85A2]" />
                <h3 className="font-bold text-base text-[#18181B]">Top 5 Edisi Terlaris</h3>
              </div>
              <span className="text-[11px] font-semibold text-zinc-500">Order Aktif &amp; Selesai</span>
            </div>

            {analyticsProps.topEditions.length === 0 ? (
              <p className="text-xs text-zinc-500 py-2">Belum ada data penjualan edisi.</p>
            ) : (
              <div className="space-y-2">
                {analyticsProps.topEditions.map((ed, idx) => (
                  <div
                    key={ed.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE]/80 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-[#18181B] text-[#FFB6C1] font-extrabold text-[11px] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-[#18181B] truncate">{ed.name}</p>
                        <p className="text-[11px] text-zinc-500">
                          Omzet: {formatRupiah(ed.revenue)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-extrabold text-[#18181B]">{ed.unitsSold} paket</p>
                      <p className="text-[11px] font-bold text-emerald-700">
                        Margin {formatRupiah(ed.estimatedMargin)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[#FAD1DE] p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Hourglass className="w-5 h-5 text-[#FF85A2]" />
                <h3 className="font-bold text-base text-[#18181B]">Bahan Baku Slow-Moving</h3>
              </div>
              <span className="text-[11px] font-semibold text-zinc-500">30 Hari Terakhir</span>
            </div>

            {analyticsProps.slowMovingMaterials.length === 0 ? (
              <p className="text-xs text-zinc-500 py-2">Semua bahan baku aktif bergerak normal.</p>
            ) : (
              <div className="space-y-2">
                {analyticsProps.slowMovingMaterials.map((mat) => (
                  <div
                    key={mat.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE]/80 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#18181B] truncate">{mat.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        Stok: {formatQty(mat.current_stock, mat.unit)} • Nilai{" "}
                        {formatRupiah(mat.stockValue)}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                        mat.qtyOut30d === 0
                          ? "bg-amber-100 text-amber-900 border border-amber-200"
                          : "bg-white text-zinc-700 border border-[#FAD1DE]"
                      }`}
                    >
                      Keluar: {formatQty(mat.qtyOut30d, mat.unit)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "AUDIT" ? (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B]">
                Riwayat Barang Keluar (StockOutLog)
              </h2>
              <p className="text-sm text-zinc-600 mt-1">
                Terkunci otomatis setiap kali tim packing menekan tombol &ldquo;Selesai Packing&rdquo;.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `riwayat-barang-keluar-${new Date().toISOString().slice(0, 10)}.csv`,
                  [
                    "Waktu_Packing",
                    "No_Order",
                    "Edisi_Hampers",
                    "Qty_Paket",
                    "Kardus_Luar",
                    "Staf_Packer",
                    "Komponen_Keluar",
                  ],
                  logs.map((l) => [
                    new Date(l.packed_at).toLocaleString("id-ID"),
                    l.order_number,
                    l.edition_name_snapshot,
                    l.quantity,
                    l.use_outer_box ? "Ya" : "Tidak",
                    l.packed_by_name,
                    l.items.map((it) => `${it.material_name} (${it.qty_out} ${it.unit})`).join("; "),
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#FAD1DE] text-[#18181B] text-xs sm:text-sm font-bold hover:bg-[#FFEBF0] transition self-start"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>

          {/* Filter Form */}
          <form
            onSubmit={applyFilters}
            className="bg-white rounded-2xl border border-[#FAD1DE] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-sm"
          >
            <div>
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">Dari Tanggal</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">Nama Barang</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  placeholder="Misal: Pocky / Bubble"
                  value={materialFilter}
                  onChange={(e) => setMaterialFilter(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                Staf Packing
              </label>
              <select
                value={packerFilter}
                onChange={(e) => setPackerFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
              >
                <option value="">Semua Staf</option>
                {packerNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#18181B] text-[#FFB6C1] font-bold text-xs"
              >
                <Filter className="w-3.5 h-3.5" /> Filter
              </button>
              <button
                type="button"
                onClick={resetFilters}
                className="p-2 rounded-xl border border-[#FAD1DE] text-zinc-600 hover:bg-[#FFEBF0]"
                title="Reset filter"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Log Cards */}
          {logs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#FAD1DE] p-10 text-center text-sm text-zinc-500">
              Tidak ada catatan barang keluar sesuai filter tersebut.
            </div>
          ) : (
            <div className="space-y-3.5">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="bg-white rounded-2xl border border-[#FAD1DE] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#FAD1DE]/60">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-sm text-[#18181B]">
                        {log.order_number}
                      </span>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FFEBF0] border border-[#FAD1DE]">
                        {log.edition_name_snapshot} × {log.quantity}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          log.use_outer_box
                            ? "bg-[#18181B] text-[#FFB6C1]"
                            : "bg-zinc-100 text-zinc-700"
                        }`}
                      >
                        {log.use_outer_box ? "Pakai Kardus Luar" : "Tanpa Kardus Luar"}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-zinc-600">
                      <span className="inline-flex items-center gap-1 font-bold text-[#18181B]">
                        <PackageCheck className="w-3.5 h-3.5 text-[#FF85A2]" />
                        {log.packed_by_name}
                      </span>
                      <span>{new Date(log.packed_at).toLocaleString("id-ID")}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {log.items.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE]/70 text-xs"
                      >
                        <span className="font-medium text-[#18181B] truncate pr-2">
                          {it.material_name}
                        </span>
                        <span className="font-extrabold text-[#18181B] shrink-0">
                          {formatQty(it.qty_out, it.unit)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <FinanceClient {...financeProps} />
      )}
    </div>
  );
}
