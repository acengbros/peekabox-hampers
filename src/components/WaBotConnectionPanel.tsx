"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  QrCode,
  RefreshCw,
  Smartphone,
  WifiOff,
} from "lucide-react";

type WaQrResponse =
  | { status: "connected" }
  | { status: "qr"; qrDataUrl: string }
  | { status: "waiting" };

export default function WaBotConnectionPanel() {
  const [data, setData] = useState<WaQrResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);

  const applyResponse = useCallback(
    (ok: boolean, json: Partial<WaQrResponse> & { error?: string }) => {
      if (!ok) {
        setErrorMsg(json.error || "Gagal mengambil status koneksi WhatsApp Bot.");
        setData(null);
        return;
      }

      setErrorMsg(null);
      if (json.status === "connected") {
        setData({ status: "connected" });
      } else if (json.status === "qr" && typeof json.qrDataUrl === "string") {
        setData({ status: "qr", qrDataUrl: json.qrDataUrl });
      } else {
        setData({ status: "waiting" });
      }
      setLastCheckedAt(
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    },
    []
  );

  const fetchQrStatus = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await fetch("/api/wa-bot/qr", { cache: "no-store" });
        const json = (await res.json()) as Partial<WaQrResponse> & { error?: string };
        applyResponse(res.ok, json);
      } catch {
        setErrorMsg(
          "Bot WhatsApp sedang restart atau koneksi ke server terputus. Coba refresh sebentar lagi."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [applyResponse]
  );

  useEffect(() => {
    let active = true;
    fetch("/api/wa-bot/qr", { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json()) as Partial<WaQrResponse> & { error?: string };
        if (!active) return;
        applyResponse(res.ok, json);
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg(
          "Bot WhatsApp sedang restart atau koneksi ke server terputus. Coba refresh sebentar lagi."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyResponse]);

  // Auto-refresh 10 detik saat QR tampil, 5 detik saat waiting, dan berhenti saat connected
  useEffect(() => {
    const status = data?.status;
    if (status !== "qr" && status !== "waiting") return;
    const intervalMs = status === "qr" ? 10_000 : 5_000;
    const timer = setInterval(() => {
      void fetchQrStatus(false);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [data?.status, fetchQrStatus]);

  return (
    <div className="bg-white rounded-3xl border border-[#FAD1DE] shadow-sm overflow-hidden">
      <div className="px-5 py-4 bg-[#141414] text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#FF85A2] text-[#141414] flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold tracking-tight">
              Koneksi WhatsApp Bot
            </h2>
            <p className="text-xs text-[#FFB6C1]">
              Khusus 2 Owner Resmi • Sesi tersimpan di server bot Railway
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchQrStatus(true)}
          disabled={refreshing || loading}
          className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-[#FF85A2] hover:text-[#141414] text-[#FFB6C1] border border-white/15 text-xs font-bold transition disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${refreshing || loading ? "animate-spin" : ""}`}
          />
          {data?.status === "qr" ? "Refresh QR" : "Cek Status"}
        </button>
      </div>

      <div className="p-6 sm:p-8 bg-[#FFF5F8]/55">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-10 text-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#FF85A2]" />
            <p className="text-sm font-semibold text-zinc-600">
              Menghubungi server WhatsApp Bot...
            </p>
          </div>
        ) : errorMsg ? (
          <div className="max-w-lg mx-auto rounded-2xl bg-amber-50 border border-amber-200 p-5 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <WifiOff className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-amber-950">Bot Belum Terjangkau</p>
            <p className="text-xs text-amber-800 leading-relaxed">{errorMsg}</p>
            <button
              type="button"
              onClick={() => void fetchQrStatus(true)}
              disabled={refreshing}
              className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#141414] text-[#FFB6C1] text-xs font-bold hover:bg-zinc-800 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Coba Lagi
            </button>
          </div>
        ) : data?.status === "connected" ? (
          <div className="max-w-lg mx-auto rounded-2xl bg-white border border-emerald-200 p-6 text-center space-y-3 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-300 text-emerald-800 text-xs font-extrabold">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              WhatsApp PeekaBoox Terhubung
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Bot PeekaMin aktif menerima dan membalas pesan WhatsApp pelanggan secara
              otomatis.
            </p>
            {lastCheckedAt && (
              <p className="text-[11px] text-zinc-400">
                Terakhir diperiksa pukul {lastCheckedAt}
              </p>
            )}
          </div>
        ) : data?.status === "qr" ? (
          <div className="max-w-md mx-auto flex flex-col items-center text-center space-y-4">
            <div className="p-5 rounded-3xl bg-white border-2 border-[#FAD1DE] shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={data.qrDataUrl}
                alt="QR Code WhatsApp PeekaBoox"
                className="w-60 h-60 sm:w-72 sm:h-72 object-contain bg-white"
              />
            </div>

            <div className="rounded-2xl bg-white border border-[#FAD1DE] p-4 space-y-2 w-full">
              <div className="flex items-center justify-center gap-2 text-xs font-extrabold text-[#141414]">
                <Smartphone className="w-4 h-4 text-[#D81B60]" />
                Langkah Tautkan Perangkat
              </div>
              <p className="text-xs text-zinc-700 leading-relaxed">
                Buka <strong>WhatsApp PeekaBoox</strong> →{" "}
                <strong>Perangkat Tertaut</strong> → <strong>Tautkan Perangkat</strong>,
                lalu scan QR ini.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void fetchQrStatus(true)}
                disabled={refreshing}
                className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#141414] hover:bg-zinc-800 text-[#FFB6C1] text-xs font-bold transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Refresh QR
              </button>
              <span className="text-[11px] font-semibold text-zinc-500">
                Auto-refresh tiap 10 detik
              </span>
            </div>
          </div>
        ) : (
          <div className="max-w-lg mx-auto rounded-2xl bg-white border border-[#FAD1DE] p-6 text-center space-y-3 shadow-xs">
            <Loader2 className="w-7 h-7 animate-spin text-[#FF85A2] mx-auto" />
            <p className="text-sm font-bold text-[#141414]">
              Menunggu QR code dari bot...
            </p>
            <p className="text-xs text-zinc-500">
              QR sedang disiapkan oleh server bot. Memeriksa ulang otomatis setiap
              5 detik atau klik Cek Status kapan saja.
            </p>
            <button
              type="button"
              onClick={() => void fetchQrStatus(true)}
              disabled={refreshing}
              className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#141414] hover:bg-zinc-800 text-[#FFB6C1] text-xs font-bold transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Cek Status
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
