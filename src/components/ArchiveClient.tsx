"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  ImageIcon,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";

type PeriodMode = "MONTH" | "RANGE" | "ALL";

interface StorageStatusData {
  dbBytes: number;
  dbLimitBytes: number;
  dbLimitMb: number;
  dbPercent: number;
  screenshotBytes: number;
  screenshotCount: number;
  screenshotLimitBytes: number;
  screenshotLimitMb: number;
  screenshotPercent: number;
  bucketConfigured: boolean;
  bucketExists?: boolean;
  storageError?: string | null;
  envStatus?: {
    hasSupabaseUrl: boolean;
    hasServiceRoleKey: boolean;
    hasAnonKey: boolean;
  };
}

interface PurgeResult {
  ok: boolean;
  ordersDeleted: number;
  storageDeleted: number;
  logsDeleted: number;
  logPurgeNotice: string | null;
}

interface ArchiveClientProps {
  defaultMonth: number;
  defaultYear: number;
  defaultStartDate: string;
  defaultEndDate: string;
}

const MONTH_OPTIONS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2).replace(".", ",")} GB`;
  }
  if (mb < 0.1) {
    return `${(bytes / 1024).toFixed(1).replace(".", ",")} KB`;
  }
  return `${mb.toFixed(1).replace(".", ",")} MB`;
}

function getBarColor(pct: number): string {
  if (pct >= 85) return "bg-red-500";
  if (pct >= 65) return "bg-amber-400";
  return "bg-[#FF85A2]";
}

export default function ArchiveClient({
  defaultMonth,
  defaultYear,
  defaultStartDate,
  defaultEndDate,
}: ArchiveClientProps) {
  const [status, setStatus] = useState<StorageStatusData | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [mode, setMode] = useState<PeriodMode>("MONTH");
  const [month, setMonth] = useState<number>(defaultMonth);
  const [year, setYear] = useState<number>(defaultYear);
  const [startDate, setStartDate] = useState<string>(defaultStartDate);
  const [endDate, setEndDate] = useState<string>(defaultEndDate);
  const [includeActivityLogs, setIncludeActivityLogs] = useState<boolean>(true);

  const [purgeAfterExport, setPurgeAfterExport] = useState<boolean>(false);
  const [confirmText, setConfirmText] = useState<string>("");

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [phaseLabel, setPhaseLabel] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    filename: string;
    ordersCount: number;
    logsCount: number;
    purgeResult: PurgeResult | null;
  } | null>(null);

  const yearOptions = Array.from({ length: 5 }, (_, i) => defaultYear - 3 + i);

  const loadStorageStatus = useCallback(async () => {
    const res = await fetch("/api/storage-status", { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Gagal memuat status storage.");
    }
    return data as StorageStatusData;
  }, []);

  const handleRefreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const data = await loadStorageStatus();
      setStatus(data);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : "Gagal memuat status storage."
      );
    } finally {
      setLoadingStatus(false);
    }
  }, [loadStorageStatus]);

  useEffect(() => {
    let active = true;
    loadStorageStatus()
      .then((data) => {
        if (!active) return;
        setStatus(data);
        setStatusError(null);
      })
      .catch((err) => {
        if (!active) return;
        setStatusError(
          err instanceof Error ? err.message : "Gagal memuat status storage."
        );
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [loadStorageStatus]);

  async function handleExportAndOptionalPurge(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessInfo(null);

    if (mode === "RANGE" && (!startDate || !endDate)) {
      setErrorMsg("Pilih tanggal mulai dan tanggal akhir terlebih dahulu.");
      return;
    }

    if (mode === "RANGE" && startDate > endDate) {
      setErrorMsg("Tanggal mulai tidak boleh lebih besar dari tanggal akhir.");
      return;
    }

    if (purgeAfterExport && confirmText.trim() !== "HAPUS") {
      setErrorMsg(
        'Ketik "HAPUS" (huruf kapital) untuk mengaktifkan pembersihan data setelah export.'
      );
      return;
    }

    setSubmitting(true);
    setPhaseLabel("Mengumpulkan data, Excel & screenshot ke ZIP...");

    const payload = {
      mode,
      month,
      year,
      startDate,
      endDate,
      includeActivityLogs,
    };

    try {
      const exportRes = await fetch("/api/archive/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!exportRes.ok) {
        const errData = await exportRes.json().catch(() => ({}));
        throw new Error(
          (errData as { error?: string }).error ||
            "Gagal membuat file arsip ZIP."
        );
      }

      const filenameHeader = exportRes.headers.get("X-Archive-Filename");
      const contentDisposition = exportRes.headers.get("Content-Disposition");
      const filenameMatch = contentDisposition?.match(/filename="([^"]+)"/);
      const filename =
        filenameHeader ||
        filenameMatch?.[1] ||
        `arsip-peekaboox-${defaultYear}.zip`;

      const ordersCount = Number(
        exportRes.headers.get("X-Exported-Orders") || "0"
      );
      const logsCount = Number(
        exportRes.headers.get("X-Exported-Logs") || "0"
      );

      const zipBlob = await exportRes.blob();
      if (!zipBlob || zipBlob.size === 0) {
        throw new Error("File ZIP kosong atau gagal diunduh.");
      }

      // Trigger download and verify blob URL is created cleanly before any purge
      const blobUrl = URL.createObjectURL(zipBlob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);

      let purgeResult: PurgeResult | null = null;

      if (purgeAfterExport && confirmText.trim() === "HAPUS") {
        setPhaseLabel(
          "Export ZIP selesai! Membersihkan data lama & screenshot..."
        );
        const purgeRes = await fetch("/api/archive/purge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payload,
            confirmText: "HAPUS",
          }),
        });

        const purgeData = await purgeRes.json().catch(() => ({}));
        if (!purgeRes.ok) {
          throw new Error(
            (purgeData as { error?: string }).error ||
              "File ZIP berhasil diunduh, tetapi pembersihan database gagal."
          );
        }
        purgeResult = purgeData as PurgeResult;
        setPurgeAfterExport(false);
        setConfirmText("");
        await handleRefreshStatus();
      }

      setSuccessInfo({
        filename,
        ordersCount,
        logsCount,
        purgeResult,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Terjadi kesalahan proses arsip."
      );
    } finally {
      setSubmitting(false);
      setPhaseLabel("");
    }
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE] mb-2">
            <HardDrive className="w-3.5 h-3.5 text-[#FF85A2]" />
            Khusus 2 Owner Resmi
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#18181B] tracking-tight">
            Storage, Export & Arsip Data
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            Pantau kapasitas database & bucket screenshot, backup ke ZIP + Excel
            offline, dan bersihkan data lama dengan aman.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshStatus}
          disabled={loadingStatus}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-[#FFEBF0]/60 border border-[#FAD1DE] text-xs font-bold text-[#18181B] shadow-sm transition-colors disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw
            className={`w-4 h-4 text-[#FF85A2] ${loadingStatus ? "animate-spin" : ""}`}
          />
          Refresh Storage
        </button>
      </div>

      {/* Section 1: Real-time Storage Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* PostgreSQL Card */}
        <div className="rounded-2xl bg-white border border-[#FAD1DE] shadow-sm p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFEBF0] border border-[#FAD1DE] flex items-center justify-center text-[#18181B]">
                <Database className="w-5 h-5 text-[#FF85A2]" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#18181B]">
                  Database PostgreSQL
                </h2>
                <p className="text-xs text-zinc-500">
                  Ukuran aktual tabel Supabase
                </p>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE]">
              {status
                ? `${status.dbPercent.toFixed(1).replace(".", ",")}%`
                : "—"}
            </span>
          </div>

          {loadingStatus && !status ? (
            <div className="h-10 flex items-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#FF85A2]" />
              Menghitung ukuran database...
            </div>
          ) : status ? (
            <>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-extrabold text-[#18181B] text-lg">
                  {formatBytes(status.dbBytes)}
                </span>
                <span className="text-xs text-zinc-500 font-medium">
                  Batas: {status.dbLimitMb} MB
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#FFEBF0] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getBarColor(
                    status.dbPercent
                  )}`}
                  style={{
                    width: `${Math.min(100, Math.max(2, status.dbPercent))}%`,
                  }}
                />
              </div>
            </>
          ) : (
            <p className="text-xs text-red-600 font-medium">{statusError}</p>
          )}
        </div>

        {/* Supabase Bucket Card */}
        <div className="rounded-2xl bg-white border border-[#FAD1DE] shadow-sm p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFEBF0] border border-[#FAD1DE] flex items-center justify-center text-[#18181B]">
                <ImageIcon className="w-5 h-5 text-[#FF85A2]" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[#18181B]">
                  Screenshot (payment-proofs)
                </h2>
                <p className="text-xs text-zinc-500">
                  {status
                    ? `${status.screenshotCount} file tersimpan`
                    : "Memeriksa bucket..."}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE]">
              {status
                ? `${status.screenshotPercent.toFixed(1).replace(".", ",")}%`
                : "—"}
            </span>
          </div>

          {loadingStatus && !status ? (
            <div className="h-10 flex items-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#FF85A2]" />
              Menghitung bucket screenshot...
            </div>
          ) : status ? (
            <>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-extrabold text-[#18181B] text-lg">
                  {formatBytes(status.screenshotBytes)}
                </span>
                <span className="text-xs text-zinc-500 font-medium">
                  Batas: {(status.screenshotLimitMb / 1024).toFixed(0)} GB (
                  {status.screenshotLimitMb} MB)
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#FFEBF0] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getBarColor(
                    status.screenshotPercent
                  )}`}
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        status.screenshotBytes > 0 ? 2 : 0,
                        status.screenshotPercent
                      )
                    )}%`,
                  }}
                />
              </div>
              {(!status.bucketConfigured || status.storageError) && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed">
                  {status.envStatus &&
                  (!status.envStatus.hasSupabaseUrl ||
                    !status.envStatus.hasServiceRoleKey) ? (
                    <>
                      Env runtime belum terbaca (
                      <code className="font-mono">
                        NEXT_PUBLIC_SUPABASE_URL
                      </code>
                      :{" "}
                      <strong>
                        {status.envStatus.hasSupabaseUrl ? "OK" : "KOSONG"}
                      </strong>
                      ,{" "}
                      <code className="font-mono">
                        SUPABASE_SERVICE_ROLE_KEY
                      </code>
                      :{" "}
                      <strong>
                        {status.envStatus.hasServiceRoleKey ? "OK" : "KOSONG"}
                      </strong>
                      ). Pastikan sudah ada di <code className="font-mono">.env</code>{" "}
                      lalu restart <code className="font-mono">npm run dev</code>; metrik
                      saat ini menghitung Base64 di DB.
                    </>
                  ) : status.storageError ? (
                    <>
                      Info Supabase Storage: <strong>{status.storageError}</strong>{" "}
                      (Metrik saat ini menghitung bukti Base64 di DB.)
                    </>
                  ) : (
                    <>
                      Bucket <code className="font-mono">payment-proofs</code> belum
                      dapat diakses; metrik saat ini menghitung bukti Base64 di DB.
                    </>
                  )}
                </p>
              )}
            </>
          ) : (
            <p className="text-xs text-red-600 font-medium">{statusError}</p>
          )}
        </div>
      </section>

      {/* Section 2: Export & Archive Form */}
      <form
        onSubmit={handleExportAndOptionalPurge}
        className="rounded-2xl bg-white border border-[#FAD1DE] shadow-sm p-5 sm:p-6 space-y-6"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-[#FAD1DE]">
          <div className="w-10 h-10 rounded-xl bg-[#18181B] text-[#FFB6C1] flex items-center justify-center shrink-0">
            <Archive className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#18181B]">
              Export Arsip `.zip` + Excel Dinamis
            </h2>
            <p className="text-xs text-zinc-500">
              Berisi file Excel (3 sheet + rumus laba otomatis + hyperlink bukti
              offline) & folder <code className="font-mono">screenshots/</code>.
            </p>
          </div>
        </div>

        {/* Period Mode Selector */}
        <div className="space-y-3">
          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-600">
            Pilih Periode Export
          </label>
          <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE]">
            {(
              [
                { id: "MONTH", label: "Per Bulan" },
                { id: "RANGE", label: "Rentang Tanggal" },
                { id: "ALL", label: "Semua Data" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  mode === tab.id
                    ? "bg-[#18181B] text-[#FFB6C1] shadow-sm"
                    : "text-zinc-600 hover:text-[#18181B] hover:bg-white/80"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {mode === "MONTH" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 max-w-md">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1.5">
                  Bulan
                </label>
                <select
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF5F8]/60 border border-[#FAD1DE] text-sm font-medium text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]/50"
                >
                  {MONTH_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1.5">
                  Tahun
                </label>
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF5F8]/60 border border-[#FAD1DE] text-sm font-medium text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]/50"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {mode === "RANGE" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 max-w-md">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1.5">
                  Dari Tanggal
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF5F8]/60 border border-[#FAD1DE] text-sm font-medium text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]/50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 mb-1.5">
                  Sampai Tanggal
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF5F8]/60 border border-[#FAD1DE] text-sm font-medium text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]/50"
                />
              </div>
            </div>
          )}

          {mode === "ALL" && (
            <p className="text-xs text-zinc-500 pt-1">
              Seluruh data pesanan yang tercatat akan di-export dan file ZIP
              dinamai sesuai bulan & tahun hari ini.
            </p>
          )}
        </div>

        {/* Include Activity Logs Checkbox */}
        <label className="flex items-start gap-3 p-4 rounded-2xl bg-[#FFF5F8]/70 border border-[#FAD1DE] cursor-pointer hover:bg-[#FFEBF0]/60 transition-colors">
          <input
            type="checkbox"
            checked={includeActivityLogs}
            onChange={(e) => setIncludeActivityLogs(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#FAD1DE] accent-[#18181B]"
          />
          <div>
            <span className="text-sm font-bold text-[#18181B] block">
              Sertakan Log Aktivitas (Sheet 3)
            </span>
            <span className="text-xs text-zinc-600">
              Menambahkan sheet khusus catatan aktivitas Owner & Tim Packer pada
              periode yang dipilih.
            </span>
          </div>
        </label>

        {/* Danger Zone: Purge Checkbox (unchecked by default) */}
        <div
          className={`rounded-2xl border p-4 space-y-3 transition-colors ${
            purgeAfterExport
              ? "bg-red-50 border-red-300"
              : "bg-zinc-50/80 border-zinc-200"
          }`}
        >
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={purgeAfterExport}
              onChange={(e) => {
                setPurgeAfterExport(e.target.checked);
                if (!e.target.checked) setConfirmText("");
              }}
              className="mt-0.5 h-4 w-4 rounded border-red-400 accent-red-600"
            />
            <div className="space-y-1">
              <span className="text-sm font-bold text-red-700 flex items-center gap-1.5">
                <Trash2 className="w-4 h-4" />
                Hapus data & screenshot dari database setelah berhasil di-export
              </span>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Opsi ini hanya dijalankan <strong>setelah file `.zip` sukses terunduh</strong>.
                Hanya menghapus pesanan yang sudah selesai/final (
                <code className="font-mono text-[#18181B]">SHIPPED</code>,{" "}
                <code className="font-mono text-[#18181B]">CANCELLED</code>,{" "}
                <code className="font-mono text-[#18181B]">RETURNED</code>, atau pembayaran{" "}
                <code className="font-mono text-[#18181B]">REJECTED</code>). Akun{" "}
                <code className="font-mono text-[#18181B]">users</code>, edisi, bahan baku,
                serta pesanan yang masih menunggu verifikasi/packing tetap aman.
              </p>
            </div>
          </label>

          {purgeAfterExport && (
            <div className="pl-7 pt-2 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-red-700">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  Ketik <strong className="text-red-900">HAPUS</strong> untuk
                  konfirmasi pembersihan data periode ini:
                </span>
              </div>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Ketik HAPUS"
                className="w-full sm:w-64 px-3.5 py-2 rounded-xl bg-white border border-red-300 text-sm font-bold tracking-wider text-[#18181B] placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-red-400/50"
              />
            </div>
          )}
        </div>

        {/* Feedback alerts */}
        {errorMsg && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-sm font-medium text-red-800">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successInfo && (
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-emerald-950">
                Arsip berhasil diunduh: {successInfo.filename}
              </p>
              <p className="text-xs text-emerald-800">
                Berisi {successInfo.ordersCount} pesanan
                {includeActivityLogs
                  ? ` dan ${successInfo.logsCount} log aktivitas`
                  : ""}
                . Ekstrak file ZIP agar link &quot;Lihat Bukti&quot; di Excel
                bisa dibuka langsung secara offline.
              </p>
              {successInfo.purgeResult && (
                <p className="text-xs font-semibold text-amber-800 pt-1">
                  Pembersihan selesai: {successInfo.purgeResult.ordersDeleted}{" "}
                  pesanan final, {successInfo.purgeResult.storageDeleted}{" "}
                  screenshot storage, dan {successInfo.purgeResult.logsDeleted}{" "}
                  log aktivitas dihapus.
                  {successInfo.purgeResult.logPurgeNotice
                    ? ` (${successInfo.purgeResult.logPurgeNotice})`
                    : ""}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Submit Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <p className="text-xs text-zinc-500">
            {phaseLabel || "Semua file diproses aman melalui sesi 2 Owner resmi."}
          </p>
          <button
            type="submit"
            disabled={
              submitting ||
              (purgeAfterExport && confirmText.trim() !== "HAPUS")
            }
            className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] ${
              purgeAfterExport
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "bg-[#18181B] hover:bg-zinc-800 text-[#FFB6C1]"
            }`}
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Memproses Arsip...
              </>
            ) : purgeAfterExport ? (
              <>
                <Download className="w-4 h-4" />
                Download ZIP & Bersihkan Data
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Download Arsip (.zip)
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
