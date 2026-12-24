"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Gift,
  Sparkles,
  CheckSquare,
  Square,
  Box,
  Hand,
  Undo2,
  RefreshCw,
  Inbox,
  Wrench,
  AlertOctagon,
  Camera,
  Flame,
  LogOut,
} from "lucide-react";
import { formatQty } from "@/lib/bom";
import { compressImageToUpload } from "@/lib/image-compress";

export interface PackerChecklistItem {
  raw_material_id: string;
  sku_code: string;
  name: string;
  category: "PACKAGING" | "ISI_HAMPERS" | "CONSUMABLE_OPERASIONAL";
  unit: string;
  stock_type: string;
  qty_needed: number;
  source: string;
}

export interface PackerOrderTask {
  id: string;
  order_number: string;
  channel: string;
  status: string;
  edition_name_snapshot: string;
  quantity: number;
  use_outer_box: boolean;
  sender_name: string;
  recipient_name: string;
  courier: string | null;
  tracking_number: string | null;
  wish_card_text: string | null;
  buyer_notes: string | null;
  special_note: string | null;
  deadline_at: string | null;
  checklist_items: PackerChecklistItem[];
}

interface Props {
  packerName: string;
  initialAvailableOrders: PackerOrderTask[];
  initialMyOrders: PackerOrderTask[];
}

function getDeadlineStatus(deadlineIso: string | null): "PRIORITY_TODAY" | "UPCOMING" | null {
  if (!deadlineIso) return null;
  const d = new Date(deadlineIso);
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  return d.getTime() <= endOfToday.getTime() ? "PRIORITY_TODAY" : "UPCOMING";
}

export function PackerAccessBlockedCard({
  reason,
  message,
}: {
  reason: "FLAGGED" | "EXPIRED" | "INACTIVE";
  message: string;
}) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleSignOut() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#FFF5F8] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border-2 border-red-300 shadow-soft-elevated p-6 sm:p-7 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <div>
          <p className="text-[11px] font-black uppercase tracking-widest text-red-600">
            {reason === "FLAGGED"
              ? "Akun Ditandai / Tidak Diizinkan"
              : reason === "EXPIRED"
                ? "Masa Aktif Berakhir"
                : "Akun Dinonaktifkan"}
          </p>
          <h1 className="text-lg font-extrabold text-[#18181B] mt-1">
            Akses Dashboard Packer Diblokir
          </h1>
          <p className="text-sm text-zinc-600 mt-2 leading-relaxed">{message}</p>
        </div>
        <button
          type="button"
          disabled={loggingOut}
          onClick={handleSignOut}
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#141414] text-[#FFB6C1] text-sm font-bold hover:bg-black transition disabled:opacity-50"
        >
          <LogOut className="w-4 h-4" />
          {loggingOut ? "Keluar..." : "Keluar Akun"}
        </button>
      </div>
    </div>
  );
}

export default function PackerTodoView({
  packerName,
  initialAvailableOrders,
  initialMyOrders,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<"AVAILABLE" | "MINE">(
    initialMyOrders.length > 0 ? "MINE" : "AVAILABLE"
  );
  const [availableOrders, setAvailableOrders] =
    useState<PackerOrderTask[]>(initialAvailableOrders);
  const [myOrders, setMyOrders] = useState<PackerOrderTask[]>(initialMyOrders);
  const [checkedMap, setCheckedMap] = useState<Record<string, Record<string, boolean>>>({});
  const [qcPhotos, setQcPhotos] = useState<Record<string, string>>({});
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);

  const pollingRef = useRef(false);
  const busyRef = useRef<string | null>(null);

  useEffect(() => {
    busyRef.current = busyId;
  }, [busyId]);

  const fetchOrdersSilently = useCallback(async () => {
    if (pollingRef.current) return;
    pollingRef.current = true;
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const all = (data.orders || []) as PackerOrderTask[];
        setAvailableOrders(all.filter((o) => o.status === "NEED_ASSEMBLY"));
        setMyOrders(all.filter((o) => o.status === "IN_PROGRESS"));
      } else if (res.status === 401 || res.status === 403) {
        router.refresh();
      }
    } catch {
      // Abaikan error jaringan sementara saat background sync
    } finally {
      pollingRef.current = false;
    }
  }, [router]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (busyRef.current) return;
      fetchOrdersSilently();
    }, 5000);
    return () => clearInterval(timer);
  }, [fetchOrdersSilently]);

  async function refreshOrders(withRouterRefresh = false) {
    setRefreshing(true);
    try {
      await fetchOrdersSilently();
      if (withRouterRefresh) router.refresh();
    } finally {
      setRefreshing(false);
    }
  }

  async function claimOrder(order: PackerOrderTask) {
    setBusyId(order.id);
    setBannerMsg(null);
    setConflictMsg(null);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CLAIM" }),
      });
      const data = await res.json();

      if (res.status === 409) {
        setConflictMsg(data.error || "Pesanan ini baru saja diambil oleh packer lain");
        await refreshOrders();
        return;
      }

      if (res.status === 401 || res.status === 403) {
        router.refresh();
      }

      if (!res.ok) {
        throw new Error(data.error || "Gagal mengambil tugas packing.");
      }

      await refreshOrders(true);
      setBannerMsg(
        `Pesanan ${order.order_number} berhasil diklaim. Silakan cek & kerjakan!`
      );
      setTab("MINE");
    } catch (err: unknown) {
      setConflictMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusyId(null);
    }
  }

  async function releaseOrder(order: PackerOrderTask) {
    setBusyId(order.id);
    setBannerMsg(null);
    setConflictMsg(null);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RELEASE" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal melepas tugas.");

      await refreshOrders(true);
      setBannerMsg(`Tugas ${order.order_number} dikembalikan ke Antrean Tersedia.`);
    } catch (err: unknown) {
      setConflictMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleQcUpload(orderId: string, file: File) {
    setUploadingId(orderId);
    setConflictMsg(null);
    try {
      const compressed = await compressImageToUpload(file, 800, 0.72);
      const fd = new FormData();
      fd.append("file", compressed.blob, `qc-${orderId}.${compressed.ext}`);
      const res = await fetch("/api/upload?folder=qc", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengunggah foto QC.");
      setQcPhotos((prev) => ({ ...prev, [orderId]: data.url || compressed.dataUrl }));
    } catch (err: unknown) {
      setConflictMsg(err instanceof Error ? err.message : "Gagal unggah foto.");
    } finally {
      setUploadingId(null);
    }
  }

  function toggleItem(orderId: string, matId: string) {
    setCheckedMap((prev) => {
      const current = prev[orderId] || {};
      return {
        ...prev,
        [orderId]: {
          ...current,
          [matId]: !current[matId],
        },
      };
    });
  }

  function toggleAllForOrder(order: PackerOrderTask) {
    const current = checkedMap[order.id] || {};
    const allChecked = order.checklist_items.every((it) => current[it.raw_material_id]);
    const next: Record<string, boolean> = {};
    for (const it of order.checklist_items) {
      next[it.raw_material_id] = !allChecked;
    }
    setCheckedMap((prev) => ({ ...prev, [order.id]: next }));
  }

  async function completePacking(order: PackerOrderTask) {
    setBusyId(order.id);
    setConflictMsg(null);
    setBannerMsg(null);

    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "READY_TO_SHIP",
          ...(qcPhotos[order.id] ? { qc_photo_url: qcPhotos[order.id] } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyelesaikan packing.");

      await refreshOrders(true);
      setBannerMsg(
        `Mantap, ${packerName}! Order ${order.order_number} selesai dipacking & tercatat di Riwayat Barang Keluar.`
      );
    } catch (err: unknown) {
      setConflictMsg(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusyId(null);
    }
  }

  function renderChecklistSection(
    orderId: string,
    title: string,
    icon: React.ReactNode,
    items: PackerChecklistItem[],
    orderChecked: Record<string, boolean>
  ) {
    if (items.length === 0) return null;
    const doneCount = items.filter((it) => orderChecked[it.raw_material_id]).length;

    return (
      <div className="rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] p-3 space-y-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#18181B]">
            {icon}
            <span>{title}</span>
          </div>
          <span className="text-[11px] font-bold text-zinc-500">
            {doneCount}/{items.length}
          </span>
        </div>

        <div className="space-y-1.5">
          {items.map((item) => {
            const checked = !!orderChecked[item.raw_material_id];
            return (
              <button
                key={item.raw_material_id}
                type="button"
                onClick={() => toggleItem(orderId, item.raw_material_id)}
                className={`cursor-pointer w-full flex items-center justify-between p-3 min-h-[48px] rounded-xl border text-left transition active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] ${
                  checked
                    ? "bg-zinc-100 border-zinc-200 text-zinc-400 line-through"
                    : "bg-white border-[#FAD1DE] text-[#18181B] hover:bg-[#FFEBF0]/40"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  {checked ? (
                    <CheckSquare className="w-5 h-5 text-[#FF85A2] shrink-0" />
                  ) : (
                    <Square className="w-5 h-5 text-zinc-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{item.name}</p>
                    {item.stock_type === "POOL" && (
                      <span className="text-[10px] font-bold uppercase text-[#FF85A2]">
                        Ambil Random (POOL)
                      </span>
                    )}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-xl text-xs font-extrabold shrink-0 ${
                    checked
                      ? "bg-zinc-200 text-zinc-500"
                      : "bg-[#FFEBF0] text-[#18181B]"
                  }`}
                >
                  {formatQty(item.qty_needed, item.unit)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-4 pb-10">
      {/* Mobile Header Summary */}
      <div className="bg-[#111111] text-white rounded-3xl p-5 border border-zinc-800 shadow-md">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold text-[#FFB6C1] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> {packerName}
              </p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-bold text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live 5d
              </span>
            </div>
            <h2 className="text-xl font-extrabold mt-0.5">
              {tab === "AVAILABLE" ? "Antrean Tersedia" : "Sedang Saya Kerjakan"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => refreshOrders(false)}
            disabled={refreshing}
            aria-label="Refresh Antrean"
            className="cursor-pointer w-11 h-11 rounded-2xl bg-zinc-900 border border-zinc-700 text-[#FFB6C1] hover:bg-zinc-800 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition shrink-0"
            title="Refresh Antrean"
          >
            <RefreshCw aria-hidden="true" className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 2 Practical Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-white border border-[#FAD1DE]">
        <button
          type="button"
          onClick={() => setTab("AVAILABLE")}
          className={`cursor-pointer min-h-[44px] flex items-center justify-center gap-1.5 py-3 px-2 rounded-xl text-xs sm:text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition ${
            tab === "AVAILABLE"
              ? "bg-[#18181B] text-[#FFB6C1] shadow-xs"
              : "text-zinc-600 hover:bg-[#FFF5F8]"
          }`}
        >
          <Inbox className="w-4 h-4 shrink-0" />
          <span>Antrean ({availableOrders.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("MINE")}
          className={`cursor-pointer min-h-[44px] flex items-center justify-center gap-1.5 py-3 px-2 rounded-xl text-xs sm:text-sm font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition ${
            tab === "MINE"
              ? "bg-[#FF85A2] text-[#111111] shadow-xs"
              : "text-zinc-600 hover:bg-[#FFF5F8]"
          }`}
        >
          <Wrench className="w-4 h-4 shrink-0" />
          <span>Dikerjakan ({myOrders.length})</span>
        </button>
      </div>

      {bannerMsg && (
        <div className="p-4 rounded-2xl bg-[#FFEBF0] border-2 border-[#FF85A2] text-[#18181B] text-sm font-bold flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 text-[#18181B] shrink-0 mt-0.5" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {conflictMsg && (
        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-900 text-sm font-bold flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <span>{conflictMsg}</span>
        </div>
      )}

      {/* TAB 1: ANTREAN TERSEDIA */}
      {tab === "AVAILABLE" ? (
        availableOrders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#FAD1DE] p-10 text-center space-y-2">
            <CheckCircle2 className="w-12 h-12 text-[#FF85A2] mx-auto" />
            <h3 className="text-lg font-extrabold text-[#18181B]">Antrean Kosong</h3>
            <p className="text-sm text-zinc-600">
              Semua pesanan sudah diambil atau selesai dipacking.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {availableOrders.map((order) => {
              const dlStatus = getDeadlineStatus(order.deadline_at);
              return (
                <div
                  key={order.id}
                  className={`bg-white rounded-3xl border-2 p-4 sm:p-5 space-y-3.5 shadow-xs ${
                    dlStatus === "PRIORITY_TODAY"
                      ? "border-[#18181B] ring-2 ring-[#FF85A2]/50"
                      : "border-[#FAD1DE]"
                  }`}
                >
                  {dlStatus === "PRIORITY_TODAY" && (
                    <div className="px-3 py-1.5 rounded-xl bg-[#FF85A2] text-[#111111] text-xs font-black flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <Flame className="w-4 h-4" /> PRIORITAS HARI INI
                      </span>
                      <span>
                        Batas:{" "}
                        {order.deadline_at
                          ? new Date(order.deadline_at).toLocaleDateString("id-ID")
                          : "Hari ini"}
                      </span>
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-zinc-500">
                        {order.order_number} • {order.channel}
                        {dlStatus === "UPCOMING" && order.deadline_at
                          ? ` • Kirim ${new Date(order.deadline_at).toLocaleDateString("id-ID")}`
                          : ""}
                      </p>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#18181B] flex items-center gap-2 mt-0.5">
                        <Gift className="w-4 h-4 text-[#FF85A2] shrink-0" />
                        <span>
                          {order.edition_name_snapshot} × {order.quantity}
                        </span>
                      </h3>
                    </div>
                    {order.special_note && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#18181B] text-[#FFB6C1] text-[10px] font-extrabold shrink-0">
                        <AlertOctagon className="w-3 h-3" /> Request
                      </span>
                    )}
                  </div>

                  <div
                    className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold inline-flex items-center gap-2 ${
                      order.use_outer_box
                        ? "bg-[#18181B] text-[#FFB6C1]"
                        : "bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE]"
                    }`}
                  >
                    {order.use_outer_box ? (
                      <>
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>PAKAI KARDUS LUAR</span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-4 h-4 shrink-0 text-[#FF85A2]" />
                        <span>TANPA KARDUS LUAR</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busyId === order.id}
                    onClick={() => claimOrder(order)}
                    className="w-full py-3.5 px-4 rounded-2xl bg-[#18181B] text-[#FFB6C1] font-extrabold text-sm hover:bg-black active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Hand className="w-4 h-4" />
                    {busyId === order.id ? "Mengunci Pesanan..." : "Ambil Packing"}
                  </button>
                </div>
              );
            })}
          </div>
        )
      ) : myOrders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#FAD1DE] p-10 text-center space-y-3">
          <Inbox className="w-12 h-12 text-[#FF85A2] mx-auto" />
          <h3 className="text-lg font-extrabold text-[#18181B]">Belum Ada Tugas Diambil</h3>
          <p className="text-sm text-zinc-600">
            Buka tab <strong>Antrean</strong> lalu ketuk &ldquo;Ambil Packing&rdquo; untuk mulai bekerja.
          </p>
          <button
            type="button"
            onClick={() => setTab("AVAILABLE")}
            className="px-5 py-2.5 rounded-2xl bg-[#18181B] text-[#FFB6C1] text-xs font-extrabold"
          >
            Lihat Antrean Tersedia ({availableOrders.length})
          </button>
        </div>
      ) : (
        /* TAB 2: SEDANG SAYA KERJAKAN */
        <div className="space-y-5">
          {myOrders.map((order, idx) => {
            const orderChecked = checkedMap[order.id] || {};
            const checkedCount = order.checklist_items.filter(
              (it) => orderChecked[it.raw_material_id]
            ).length;
            const totalItems = order.checklist_items.length;

            const isiItems = order.checklist_items.filter(
              (it) => it.category === "ISI_HAMPERS"
            );
            const packagingItems = order.checklist_items.filter(
              (it) => it.category !== "ISI_HAMPERS"
            );
            const dlStatus = getDeadlineStatus(order.deadline_at);

            return (
              <div
                key={order.id}
                className="bg-white rounded-3xl border-2 border-[#FF85A2] overflow-hidden shadow-sm"
              >
                {/* Super Prominent Outer Box Banner */}
                <div
                  className={`px-4 py-3 flex items-center justify-between gap-2 ${
                    order.use_outer_box
                      ? "bg-[#18181B] text-[#FFB6C1]"
                      : "bg-[#FFEBF0] text-[#18181B] border-b border-[#FAD1DE]"
                  }`}
                >
                  <div className="flex items-center gap-2 font-black text-xs sm:text-sm tracking-wide uppercase">
                    {order.use_outer_box ? (
                      <>
                        <ShieldCheck className="w-5 h-5 shrink-0" />
                        <span>PAKAI KARDUS LUAR (+0.3m Bubble)</span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-5 h-5 shrink-0 text-[#FF85A2]" />
                        <span>TANPA KARDUS LUAR (1.0m Bubble)</span>
                      </>
                    )}
                  </div>
                  <span className="text-[11px] font-extrabold opacity-80">#{idx + 1}</span>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  {dlStatus === "PRIORITY_TODAY" && (
                    <div className="px-3.5 py-2 rounded-2xl bg-[#FF85A2] text-[#111111] text-xs font-black flex items-center gap-2">
                      <Flame className="w-4 h-4 shrink-0" />
                      <span>PRIORITAS HARI INI — Segera selesaikan sebelum batas kirim!</span>
                    </div>
                  )}

                  {/* HIGH-CONTRAST SPECIAL NOTE WARNING BOX */}
                  {order.special_note && (
                    <div className="rounded-2xl bg-[#18181B] text-white border-2 border-[#FF85A2] p-3.5 shadow-sm">
                      <div className="flex items-center gap-2 text-[#FF85A2] text-xs font-black uppercase tracking-wider mb-1">
                        <AlertOctagon className="w-4 h-4 shrink-0" />
                        <span>Instruksi Khusus — Wajib Baca!</span>
                      </div>
                      <p className="text-sm font-bold text-[#FFB6C1] leading-snug">
                        {order.special_note}
                      </p>
                    </div>
                  )}

                  {/* Order Title + Small Release Button */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-zinc-500">
                        {order.order_number} • {order.channel}
                        {order.courier ? ` • ${order.courier}` : ""}
                      </p>
                      <h3 className="text-lg font-extrabold text-[#18181B] flex items-center gap-2 mt-0.5">
                        <Gift className="w-4 h-4 text-[#FF85A2] shrink-0" />
                        <span>
                          {order.edition_name_snapshot} × {order.quantity}
                        </span>
                      </h3>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => releaseOrder(order)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-[#FAD1DE] text-[11px] font-bold text-zinc-600 hover:bg-red-50 hover:text-red-700 shrink-0"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Lepas Tugas
                    </button>
                  </div>

                  {/* Wish Card Box */}
                  <div className="p-3.5 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] space-y-1.5 text-sm">
                    <div className="flex items-center justify-between text-xs font-bold text-[#18181B]">
                      <span>TO: {order.recipient_name}</span>
                      <span>FROM: {order.sender_name}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-zinc-800 italic leading-relaxed">
                      &ldquo;{order.wish_card_text || "Tidak ada catatan ucapan"}&rdquo;
                    </p>
                    {order.buyer_notes && (
                      <p className="text-xs font-semibold text-zinc-700 pt-1.5 border-t border-[#FAD1DE]">
                        Catatan Pembeli: {order.buyer_notes}
                      </p>
                    )}
                  </div>

                  {/* Grouped Checklist */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-600">
                        Checklist Rakit ({checkedCount}/{totalItems})
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleAllForOrder(order)}
                        className="text-xs font-bold text-[#18181B] underline"
                      >
                        {checkedCount === totalItems ? "Reset Semua" : "Centang Semua"}
                      </button>
                    </div>

                    {renderChecklistSection(
                      order.id,
                      "1. Isi Hampers",
                      <Gift className="w-3.5 h-3.5 text-[#FF85A2]" />,
                      isiItems,
                      orderChecked
                    )}

                    {renderChecklistSection(
                      order.id,
                      "2. Packaging & Pelindung",
                      <Box className="w-3.5 h-3.5 text-[#18181B]" />,
                      packagingItems,
                      orderChecked
                    )}
                  </div>

                  {/* Optional QC Photo Upload */}
                  <div className="p-3.5 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-[#18181B] flex items-center gap-1.5">
                        <Camera className="w-4 h-4 text-[#FF85A2]" />
                        Foto Hasil Packing (QC) — Opsional
                      </p>
                      <label className="cursor-pointer px-3 py-1.5 rounded-xl bg-white border border-[#FAD1DE] hover:bg-[#FFEBF0] text-xs font-bold text-[#18181B]">
                        {uploadingId === order.id
                          ? "Mengunggah..."
                          : qcPhotos[order.id]
                            ? "Ganti Foto"
                            : "Ambil / Pilih Foto"}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleQcUpload(order.id, f);
                          }}
                        />
                      </label>
                    </div>
                    {qcPhotos[order.id] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={qcPhotos[order.id]}
                        alt="Bukti QC"
                        className="w-full max-h-48 object-cover rounded-xl border border-[#FAD1DE]"
                      />
                    )}
                  </div>

                  {/* Main CTA Button */}
                  <button
                    type="button"
                    disabled={busyId === order.id || uploadingId === order.id}
                    onClick={() => completePacking(order)}
                    className="w-full py-4 px-5 rounded-2xl bg-[#18181B] text-[#FFB6C1] font-extrabold text-base hover:bg-black active:scale-[0.99] transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {busyId === order.id ? "Menyimpan..." : "Selesai Packing"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
