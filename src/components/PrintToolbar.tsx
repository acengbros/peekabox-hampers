"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";

interface Props {
  title: string;
  subtitle: string;
  orderIds?: string[];
}

export default function PrintToolbar({ title, subtitle, orderIds = [] }: Props) {
  async function handlePrint() {
    if (orderIds.length > 0) {
      try {
        await fetch("/api/orders/mark-printed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: orderIds }),
        });
      } catch {
        // Tetap lanjut cetak meski update status jaringan gagal
      }
    }
    window.print();
  }

  return (
    <div className="no-print sticky top-0 z-20 bg-[#111111] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800">
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-zinc-200 hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Dashboard
        </Link>
        <div>
          <p className="text-sm font-bold">{title}</p>
          <p className="text-[11px] text-[#FFB6C1]">{subtitle}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={handlePrint}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FF85A2] text-[#111111] text-xs font-extrabold hover:bg-[#F48FB1] transition"
      >
        <Printer className="w-4 h-4" />
        Cetak Sekarang (Thermal B&W)
      </button>
    </div>
  );
}
