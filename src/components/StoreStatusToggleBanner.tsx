"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Store } from "lucide-react";

export default function StoreStatusToggleBanner({
  initialComingSoon,
}: {
  initialComingSoon: boolean;
}) {
  const router = useRouter();
  const [comingSoon, setComingSoon] = useState(initialComingSoon);
  const [saving, setSaving] = useState(false);

  async function toggleMode() {
    setSaving(true);
    const nextValue = !comingSoon;
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ store_coming_soon: String(nextValue) }),
      });
      if (res.ok) {
        setComingSoon(nextValue);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={`mb-4 rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
        comingSoon
          ? "bg-amber-50 border-amber-200 text-amber-950"
          : "bg-emerald-50 border-emerald-200 text-emerald-950"
      }`}
    >
      <div className="flex items-center gap-2.5 text-xs sm:text-sm">
        {comingSoon ? (
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
        ) : (
          <Store className="w-4 h-4 text-emerald-700 shrink-0" />
        )}
        <div>
          <p className="font-extrabold">
            {comingSoon ? "Mode Segera Buka: AKTIF" : "Status Toko: BUKA"}
          </p>
          <p className="text-xs opacity-85">
            {comingSoon
              ? "Katalog tetap bisa dilihat, tombol pesan nonaktif, dan API order web menolak pesanan baru."
              : "Pemesanan web dan API order sedang aktif menerima pesanan."}
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={saving}
        onClick={toggleMode}
        className={`cursor-pointer px-4 py-2 rounded-xl text-xs font-extrabold transition-colors disabled:opacity-50 ${
          comingSoon
            ? "bg-emerald-700 text-white hover:bg-emerald-800"
            : "bg-amber-700 text-white hover:bg-amber-800"
        }`}
      >
        {saving
          ? "Menyimpan..."
          : comingSoon
            ? "Buka Toko Sekarang"
            : "Aktifkan Mode Segera Buka"}
      </button>
    </div>
  );
}
