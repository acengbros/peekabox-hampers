"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Upload,
  ClipboardList,
  Printer,
  ArrowRight,
  PackageCheck,
  Truck,
  XCircle,
  Download,
  FileSpreadsheet,
  Sparkles,
  AlertTriangle,
  CalendarClock,
  CheckSquare,
  Copy,
  Check,
  Undo2,
  UserCheck,
  MessageCircle,
  Camera,
  Flame,
  Wallet,
  PiggyBank,
  Boxes,
  Image as ImageIcon,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatQty, formatRupiah } from "@/lib/bom";
import { BRAND_NAME, BRAND_SLOGAN } from "@/lib/brand";
import type { ParsedShopeeRow } from "@/lib/shopee-parser";

export interface OrderDTO {
  id: string;
  order_number: string;
  channel: "SHOPEE" | "WHATSAPP_WEB" | "MANUAL";
  status:
    | "PENDING_PAYMENT"
    | "NEED_ASSEMBLY"
    | "IN_PROGRESS"
    | "READY_TO_SHIP"
    | "SHIPPED"
    | "CANCELLED"
    | "RETURNED";
  edition_id: string;
  edition_name_snapshot: string;
  quantity: number;
  use_outer_box: boolean;
  outer_box_fee: number | null;
  unit_price: number | null;
  total_price: number | null;
  hpp_snapshot: number | null;
  sender_name: string;
  recipient_name: string;
  recipient_phone: string | null;
  shipping_address: string | null;
  courier: string | null;
  tracking_number: string | null;
  wish_card_text: string | null;
  buyer_notes: string | null;
  special_note: string | null;
  qc_photo_url: string | null;
  payment_proof_url?: string | null;
  payment_status?: "PENDING_VERIFICATION" | "APPROVED" | "REJECTED";
  payment_reviewed_by?: string | null;
  payment_reviewed_at?: string | null;
  payment_reject_reason?: string | null;
  deadline_at: string | null;
  is_printed: boolean;
  stock_deducted: boolean;
  claimed_by_username?: string | null;
  claimed_by_name?: string | null;
  packed_by_name?: string | null;
  created_at: string;
  checklist_items?: {
    raw_material_id: string;
    name: string;
    unit: string;
    stock_type: string;
    category: string;
    qty_needed: number;
  }[];
}

interface EditionOption {
  id: string;
  name: string;
  slug: string;
  selling_price: number;
  max_stock: number;
}

interface PickingItem {
  raw_material_id: string;
  sku_code: string;
  name: string;
  category: string;
  stock_type: string;
  unit: string;
  total_qty_needed: number;
  current_stock: number;
  expired_date: string | null;
}

interface Props {
  initialOrders: OrderDTO[];
  editions: EditionOption[];
  outerBoxFee: number;
  alerts: {
    lowStockCount: number;
    fefoCount: number;
  };
  capitalCards?: {
    revolvingCapital: number;
    ownerProfitBalance: number;
    inventoryAssetValue: number;
  };
}

const STATUS_META: Record<OrderDTO["status"], { label: string; badge: string }> = {
  PENDING_PAYMENT: {
    label: "Belum Bayar",
    badge: "bg-zinc-100 text-zinc-700 border-zinc-200",
  },
  NEED_ASSEMBLY: {
    label: "Antrean Rakit",
    badge: "bg-[#FF85A2] text-[#111111] border-[#F48FB1]",
  },
  IN_PROGRESS: {
    label: "Sedang Dipacking",
    badge: "bg-amber-100 text-amber-900 border-amber-300",
  },
  READY_TO_SHIP: {
    label: "Siap Kirim",
    badge: "bg-[#FFEBF0] text-[#18181B] border-[#FAD1DE]",
  },
  SHIPPED: {
    label: "Terkirim",
    badge: "bg-[#18181B] text-[#FFB6C1] border-[#18181B]",
  },
  CANCELLED: {
    label: "Dibatalkan",
    badge: "bg-red-50 text-red-700 border-red-200",
  },
  RETURNED: {
    label: "Retur",
    badge: "bg-orange-100 text-orange-900 border-orange-300",
  },
};

export default function OrdersClient({
  initialOrders,
  editions,
  outerBoxFee,
  alerts,
  capitalCards,
}: Props) {
  const router = useRouter();

  const [orders, setOrders] = useState<OrderDTO[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [copiedPublic, setCopiedPublic] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [proofLightboxOrder, setProofLightboxOrder] = useState<OrderDTO | null>(null);
  const [rejectTarget, setRejectTarget] = useState<OrderDTO | null>(null);
  const [rejectReason, setRejectReason] = useState("Dana belum masuk mutasi / bukti tidak jelas");

  // Manual Order Modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    edition_id: editions[0]?.id || "",
    quantity: 1,
    use_outer_box: false,
    status: "NEED_ASSEMBLY" as "PENDING_PAYMENT" | "NEED_ASSEMBLY",
    sender_name: "",
    recipient_name: "",
    recipient_phone: "",
    shipping_address: "",
    courier: "SPX Express",
    tracking_number: "",
    wish_card_text: "",
    special_note: "",
    deadline_at: "",
  });

  // AI Chat-to-Order Parser
  const [chatPaste, setChatPaste] = useState("");
  const [aiExtracting, setAiExtracting] = useState(false);
  const [aiParseNotice, setAiParseNotice] = useState<string | null>(null);

  // Cancel / Return Modal
  const [returnTarget, setReturnTarget] = useState<OrderDTO | null>(null);
  const [returnMode, setReturnMode] = useState<"CANCELLED" | "RETURNED">("CANCELLED");
  const [returnSelection, setReturnSelection] = useState<
    Record<string, { checked: boolean; qty: number }>
  >({});

  // Shopee Importer Modal
  const [importOpen, setImportOpen] = useState(false);
  const [parsedRows, setParsedRows] = useState<ParsedShopeeRow[]>([]);
  const [importStatus, setImportStatus] = useState<"PENDING_PAYMENT" | "NEED_ASSEMBLY">(
    "NEED_ASSEMBLY"
  );
  const [importing, setImporting] = useState(false);

  // Smart Picking List Modal
  const [pickingOpen, setPickingOpen] = useState(false);
  const [pickingData, setPickingData] = useState<{
    orderCount: number;
    totalPackages: number;
    outerBoxCount: number;
    pickingItems: PickingItem[];
  } | null>(null);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  async function refreshOrders() {
    const res = await fetch("/api/orders");
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders);
    }
    router.refresh();
  }

  async function transitionStatus(orderId: string, nextStatus: OrderDTO["status"]) {
    setBusyId(orderId);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui status");
      setInfoMsg(
        nextStatus === "NEED_ASSEMBLY"
          ? "Stok komponen ter-booking & pesanan masuk antrean Packer (NEED_ASSEMBLY)."
          : nextStatus === "READY_TO_SHIP"
            ? "Pesanan selesai dipacking & riwayat barang keluar (StockOutLog) terkunci."
            : `Status pesanan diperbarui ke ${STATUS_META[nextStatus].label}.`
      );
      await refreshOrders();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setBusyId(null);
    }
  }

  async function submitManualOrder(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(manualForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal menyimpan order manual.");
      return;
    }
    setManualOpen(false);
    setManualForm({
      ...manualForm,
      sender_name: "",
      recipient_name: "",
      recipient_phone: "",
      shipping_address: "",
      tracking_number: "",
      wish_card_text: "",
      special_note: "",
    });
    setInfoMsg(`Order ${data.order.order_number} berhasil dibuat & siap diproses.`);
    await refreshOrders();
  }

  async function extractChatOrder() {
    if (!chatPaste.trim()) return;
    setAiExtracting(true);
    setAiParseNotice(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai/parse-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chatText: chatPaste }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengekstrak chat.");
      const p = data.parsed;
      setManualForm((prev) => ({
        ...prev,
        edition_id: p.matched_edition_id || prev.edition_id,
        quantity: Math.max(1, Number(p.quantity || 1)),
        use_outer_box: Boolean(p.use_outer_box),
        sender_name: p.sender_name || prev.sender_name,
        recipient_name: p.recipient_name || prev.recipient_name,
        recipient_phone: p.recipient_phone || prev.recipient_phone,
        shipping_address: p.shipping_address || prev.shipping_address,
        courier: p.courier || prev.courier,
        wish_card_text: p.wish_card_text || prev.wish_card_text,
        special_note: p.special_note || prev.special_note,
      }));
      setAiParseNotice(
        data.notice || "Chat berhasil diekstrak ke form order di bawah!"
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error AI parser");
    } finally {
      setAiExtracting(false);
    }
  }

  function openReturnModal(order: OrderDTO) {
    setReturnTarget(order);
    setReturnMode(order.status === "SHIPPED" ? "RETURNED" : "CANCELLED");
    const init: Record<string, { checked: boolean; qty: number }> = {};
    for (const item of order.checklist_items || []) {
      const isConsumableBulk =
        item.stock_type === "BULK" || item.category === "CONSUMABLE_OPERASIONAL";
      init[item.raw_material_id] = {
        checked: !isConsumableBulk,
        qty: item.qty_needed,
      };
    }
    setReturnSelection(init);
  }

  async function submitReturnOrCancel() {
    if (!returnTarget) return;
    setBusyId(returnTarget.id);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const isPackedOrShipped =
        returnTarget.status === "READY_TO_SHIP" || returnTarget.status === "SHIPPED";

      const returnedItems = isPackedOrShipped
        ? Object.entries(returnSelection)
            .filter(([, v]) => v.checked && v.qty > 0)
            .map(([raw_material_id, v]) => ({
              raw_material_id,
              qty_to_restore: v.qty,
            }))
        : undefined;

      const res = await fetch(`/api/orders/${returnTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: returnMode,
          ...(returnedItems ? { returned_items: returnedItems } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memproses pembatalan/retur.");

      setInfoMsg(
        isPackedOrShipped
          ? `Order ${returnTarget.order_number} ditandai ${STATUS_META[returnMode].label} & ${returnedItems?.length || 0} jenis item utuh dikembalikan ke stok.`
          : `Order ${returnTarget.order_number} ${STATUS_META[returnMode].label} & seluruh stok booking dikembalikan ke gudang.`
      );
      setReturnTarget(null);
      await refreshOrders();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setBusyId(null);
    }
  }

  async function handleFileUpload(file: File) {
    setErrorMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/orders/import", {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal mem-parsing file Shopee.");
      return;
    }
    setParsedRows(data.rows || []);
  }

  async function confirmShopeeImport() {
    if (parsedRows.length === 0) return;
    setImporting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/orders/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: parsedRows, initial_status: importStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal import order.");

      const duplicateCount = Number(data.alreadyExistsCount ?? data.skippedCount ?? 0);
      setInfoMsg(
        `Berhasil import ${data.createdCount} pesanan baru, ${duplicateCount} pesanan dilewati karena sudah ada.${
          data.errors?.length ? ` Catatan: ${data.errors.join(" | ")}` : ""
        }`
      );
      setImportOpen(false);
      setParsedRows([]);
      await refreshOrders();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error import");
    } finally {
      setImporting(false);
    }
  }

  function downloadSampleShopeeCsv() {
    const csv = [
      "No. Pesanan,Nama Produk,Nama Variasi,Jumlah,Total Pembayaran,Nama Penerima,No. Telepon,Alamat Pengiriman,Opsi Pengiriman,No. Resi,Catatan dari Pembeli",
      'SHP-DEMO-101,Hampers Ulang Tahun Aesthetic,"Birthday Pink + Kardus Pelapis",1,82000,Salsa Putri,08123456001,"Jl. Melati No 8 Jakarta Selatan",SPX Express,SPXID99887711,"Happy Birthday Salsa! Semoga sehat selalu"',
      'SHP-DEMO-102,Hampers Cokelat Manis,"Sweet Chocolate",1,99000,Alya Rahma,08561122334,"Jl. Diponegoro No 19 Bandung",J&T Express,JP7711223344,"Congrats sidang skripsinya ya Alya!"',
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-shopee-orders.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function openPickingList() {
    setErrorMsg(null);
    const res = await fetch("/api/picking-list");
    if (res.ok) {
      const data = await res.json();
      setPickingData(data);
      setCheckedIds({});
      setPickingOpen(true);
    }
  }

  const filteredOrders = orders.filter((o) => {
    if (statusFilter === "ALL") return true;
    if (statusFilter === "PENDING_VERIFICATION") {
      return (
        o.payment_status === "PENDING_VERIFICATION" &&
        o.status !== "CANCELLED" &&
        o.status !== "RETURNED"
      );
    }
    if (statusFilter === "UNPRINTED") return !o.is_printed && o.status !== "CANCELLED" && o.status !== "RETURNED";
    if (statusFilter === "CANCEL_RETURN") return o.status === "CANCELLED" || o.status === "RETURNED";
    return o.status === statusFilter;
  });

  const unprintedIds = orders
    .filter((o) => !o.is_printed && o.status !== "CANCELLED" && o.status !== "RETURNED")
    .map((o) => o.id);

  const selectedOrderIds = filteredOrders
    .filter((o) => selectedIds[o.id])
    .map((o) => o.id);

  function toggleSelectAll() {
    const allSelected =
      filteredOrders.length > 0 && filteredOrders.every((o) => selectedIds[o.id]);
    const next: Record<string, boolean> = { ...selectedIds };
    for (const o of filteredOrders) {
      next[o.id] = !allSelected;
    }
    setSelectedIds(next);
  }

  function copyPublicFormLink() {
    const slug = editions[0]?.slug || "birthday-pink";
    navigator.clipboard.writeText(`${window.location.origin}/order/${slug}`);
    setCopiedPublic(true);
    setTimeout(() => setCopiedPublic(false), 2000);
  }

  const selectedManualEdition = editions.find((e) => e.id === manualForm.edition_id);
  const manualTotalPreview =
    (selectedManualEdition?.selling_price || 0) * manualForm.quantity +
    (manualForm.use_outer_box ? outerBoxFee * manualForm.quantity : 0);

  const needAssemblyCount = orders.filter((o) => o.status === "NEED_ASSEMBLY").length;
  const inProgressCount = orders.filter((o) => o.status === "IN_PROGRESS").length;
  const readyToShipCount = orders.filter((o) => o.status === "READY_TO_SHIP").length;
  const pendingVerificationCount = orders.filter(
    (o) =>
      o.payment_status === "PENDING_VERIFICATION" &&
      o.status !== "CANCELLED" &&
      o.status !== "RETURNED"
  ).length;

  async function handleReviewPayment(
    order: OrderDTO,
    decision: "APPROVE" | "REJECT",
    reason?: string
  ) {
    setBusyId(order.id);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/review-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memverifikasi pembayaran.");

      const finalReasonText = reason?.trim() || "Dibatalkan / Ditolak oleh Owner";
      setProofLightboxOrder(null);
      setRejectTarget(null);
      setInfoMsg(
        decision === "APPROVE"
          ? `Pembayaran ${order.order_number} disetujui (Lunas) & pesanan masuk antrean Siap Packing!`
          : `Pesanan ${order.order_number} dibatalkan / ditolak (${finalReasonText}).`
      );
      await refreshOrders();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memproses verifikasi.");
    } finally {
      setBusyId(null);
    }
  }

  async function markPrinted(ids: string[]) {
    if (ids.length === 0) return;
    setOrders((prev) =>
      prev.map((o) => (ids.includes(o.id) ? { ...o, is_printed: true } : o))
    );
    try {
      await fetch("/api/orders/mark-printed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
    } catch {
      // Abaikan error sementara
    }
  }

  function buildWaFollowUpUrl(order: OrderDTO) {
    const rawPhone = (order.recipient_phone || "").replace(/[^\d]/g, "");
    const normalizedPhone = rawPhone.startsWith("0")
      ? `62${rawPhone.slice(1)}`
      : rawPhone;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const trackLink = `${origin}/cek-pesanan?q=${encodeURIComponent(order.order_number)}`;
    const statusText = STATUS_META[order.status].label;
    const msg = [
      `Halo Kak ${order.recipient_name}! Update pesanan hampers *${BRAND_NAME}* dari *${order.sender_name}*:`,
      `• No. Order: *${order.order_number}*`,
      `• Paket: ${order.edition_name_snapshot} (${order.quantity}x)`,
      `• Status: *${statusText}*`,
      order.courier || order.tracking_number
        ? `• Pengiriman: ${order.courier || "-"} ${order.tracking_number ? `(Resi: ${order.tracking_number})` : ""}`
        : null,
      ``,
      `Lacak progres & resi secara real-time di:`,
      trackLink,
      ``,
      `_${BRAND_NAME} — ${BRAND_SLOGAN}_`,
    ]
      .filter(Boolean)
      .join("\n");

    return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(msg)}`;
  }

  async function releaseClaimAsOwner(orderId: string) {
    setBusyId(orderId);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RELEASE" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal melepas claim.");
      setInfoMsg("Claim berhasil di-reset. Pesanan kembali ke Antrean Tersedia (NEED_ASSEMBLY).");
      await refreshOrders();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B]">
            Pesanan & Antrean Packing
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Input order multi-channel, cetak label termal satuan/massal, dan pantau antrean Packer.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={copyPublicFormLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#FFEBF0] border border-[#FAD1DE] text-[#18181B] text-xs font-bold hover:bg-[#FAD1DE] transition"
          >
            {copiedPublic ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copiedPublic ? "Link WA/IG Tersalin" : "Salin Form Order WA/IG"}
          </button>
          <button
            onClick={openPickingList}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF85A2] text-[#111111] text-sm font-bold hover:bg-[#F48FB1] transition"
          >
            <ClipboardList className="w-4 h-4" />
            Picking List
          </button>
          <button
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#FAD1DE] text-[#18181B] text-sm font-semibold hover:bg-[#FFEBF0] transition"
          >
            <Upload className="w-4 h-4" />
            Upload CSV Shopee
          </button>
          <button
            onClick={() => setManualOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#18181B] text-white text-sm font-semibold hover:bg-black transition"
          >
            <Plus className="w-4 h-4 text-[#FFB6C1]" />
            Input Manual
          </button>
        </div>
      </div>

      {/* 3 Kartu Saldo Utama Owner (Capital Compounding) */}
      {capitalCards && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="bg-[#111111] text-white rounded-2xl p-4 sm:p-5 border border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Saldo Modal Berputar
              </span>
              <Wallet className="w-4 h-4 text-[#FFB6C1]" />
            </div>
            <p className="text-xl sm:text-2xl font-extrabold mt-2 text-white">
              {formatRupiah(capitalCards.revolvingCapital)}
            </p>
            <p className="text-[11px] text-zinc-400 mt-1">
              HPP kembali + Reinvest profit − Kulakan
            </p>
          </div>

          <div className="bg-[#FFEBF0] text-[#18181B] rounded-2xl p-4 sm:p-5 border border-[#FF85A2]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-700">
                Saldo Profit Bersih Owner
              </span>
              <PiggyBank className="w-4 h-4 text-[#18181B]" />
            </div>
            <p className="text-xl sm:text-2xl font-extrabold mt-2 text-[#18181B]">
              {formatRupiah(capitalCards.ownerProfitBalance)}
            </p>
            <p className="text-[11px] text-zinc-600 mt-1">
              Akumulasi jatah owner aman ditarik
            </p>
          </div>

          <div className="bg-white text-[#18181B] rounded-2xl p-4 sm:p-5 border border-[#FAD1DE]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                Total Nilai Aset Stok Gudang
              </span>
              <Boxes className="w-4 h-4 text-[#FF85A2]" />
            </div>
            <p className="text-xl sm:text-2xl font-extrabold mt-2 text-[#18181B]">
              {formatRupiah(capitalCards.inventoryAssetValue)}
            </p>
            <p className="text-[11px] text-zinc-500 mt-1">
              Valuasi stok bahan baku saat ini
            </p>
          </div>
        </div>
      )}

      {/* Compact Operational Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-[#FAD1DE]">
          <p className="text-[11px] font-bold uppercase text-zinc-500">Perlu Dipacking</p>
          <p className="text-2xl font-extrabold text-[#18181B] mt-1">{needAssemblyCount}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#FAD1DE]">
          <p className="text-[11px] font-bold uppercase text-zinc-500">Siap Kirim</p>
          <p className="text-2xl font-extrabold text-[#18181B] mt-1">{readyToShipCount}</p>
        </div>
        <Link
          href="/inventory"
          className="bg-white rounded-2xl p-4 border border-[#FAD1DE] hover:bg-[#FFEBF0] transition flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-bold uppercase text-zinc-500">Stok Menipis</p>
            <p className="text-2xl font-extrabold text-[#18181B] mt-1">{alerts.lowStockCount}</p>
          </div>
          <AlertTriangle
            className={`w-5 h-5 ${alerts.lowStockCount > 0 ? "text-[#FF85A2]" : "text-zinc-300"}`}
          />
        </Link>
        <Link
          href="/inventory"
          className="bg-white rounded-2xl p-4 border border-[#FAD1DE] hover:bg-[#FFEBF0] transition flex items-center justify-between"
        >
          <div>
            <p className="text-[11px] font-bold uppercase text-zinc-500">FEFO (H-30)</p>
            <p className="text-2xl font-extrabold text-[#18181B] mt-1">{alerts.fefoCount}</p>
          </div>
          <CalendarClock
            className={`w-5 h-5 ${alerts.fefoCount > 0 ? "text-[#FF85A2]" : "text-zinc-300"}`}
          />
        </Link>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          {errorMsg}
        </div>
      )}
      {infoMsg && (
        <div className="p-3.5 rounded-xl bg-[#FFEBF0] border border-[#FF85A2] text-[#18181B] text-sm font-semibold">
          {infoMsg}
        </div>
      )}

      {/* Filter Tabs + Batch Print Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: "ALL", label: `Semua (${orders.length})` },
            {
              key: "PENDING_VERIFICATION",
              label: `Menunggu Verifikasi (${pendingVerificationCount})`,
            },
            {
              key: "NEED_ASSEMBLY",
              label: `Antrean (${needAssemblyCount})`,
            },
            {
              key: "IN_PROGRESS",
              label: `Sedang Dipacking (${inProgressCount})`,
            },
            {
              key: "PENDING_PAYMENT",
              label: `Belum Bayar (${orders.filter((o) => o.status === "PENDING_PAYMENT").length})`,
            },
            {
              key: "READY_TO_SHIP",
              label: `Siap Kirim (${readyToShipCount})`,
            },
            {
              key: "UNPRINTED",
              label: `Belum Dicetak (${unprintedIds.length})`,
            },
            {
              key: "SHIPPED",
              label: `Terkirim (${orders.filter((o) => o.status === "SHIPPED").length})`,
            },
            {
              key: "CANCEL_RETURN",
              label: `Batal / Retur (${orders.filter((o) => o.status === "CANCELLED" || o.status === "RETURNED").length})`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                statusFilter === tab.key
                  ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
                  : "bg-white text-zinc-700 border-[#FAD1DE] hover:bg-[#FFEBF0]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Batch Print Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {unprintedIds.length > 0 && (
            <>
              <Link
                href={`/print/batch?type=packing-slip&ids=${encodeURIComponent(unprintedIds.join(","))}`}
                target="_blank"
                onClick={() => markPrinted(unprintedIds)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-extrabold hover:bg-black transition shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Semua yang Belum Dicetak ({unprintedIds.length})
              </Link>
              <Link
                href={`/print/batch?type=wish-card&ids=${encodeURIComponent(unprintedIds.join(","))}`}
                target="_blank"
                onClick={() => markPrinted(unprintedIds)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFEBF0] border border-[#FF85A2] text-[#18181B] text-xs font-bold hover:bg-[#FAD1DE]"
              >
                <Printer className="w-3.5 h-3.5" />
                Wish Card ({unprintedIds.length})
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={toggleSelectAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#FAD1DE] text-xs font-bold hover:bg-[#FFEBF0]"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Pilih Semua ({selectedOrderIds.length})
          </button>
          {selectedOrderIds.length > 0 && (
            <>
              <Link
                href={`/print/batch?type=wish-card&ids=${encodeURIComponent(selectedOrderIds.join(","))}`}
                target="_blank"
                onClick={() => markPrinted(selectedOrderIds)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-bold"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Massal Wish Card ({selectedOrderIds.length})
              </Link>
              <Link
                href={`/print/batch?type=packing-slip&ids=${encodeURIComponent(selectedOrderIds.join(","))}`}
                target="_blank"
                onClick={() => markPrinted(selectedOrderIds)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF85A2] text-[#111111] text-xs font-bold"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Massal Slip A6 ({selectedOrderIds.length})
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {filteredOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#FAD1DE] p-10 text-center text-sm text-zinc-500">
            Belum ada pesanan pada filter ini.
          </div>
        ) : (
          filteredOrders.map((order) => {
            const meta = STATUS_META[order.status];
            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-[#FAD1DE] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={!!selectedIds[order.id]}
                    onChange={(e) =>
                      setSelectedIds({ ...selectedIds, [order.id]: e.target.checked })
                    }
                    className="mt-1 w-4 h-4 accent-[#18181B] shrink-0"
                    aria-label={`Pilih ${order.order_number}`}
                  />
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-sm text-[#18181B]">
                        {order.order_number}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${meta.badge}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF5F8] border border-[#FAD1DE] text-zinc-700">
                        {order.channel}
                      </span>
                      {order.use_outer_box ? (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#18181B] text-[#FFB6C1]">
                          PAKAI KARDUS LUAR (0.3m Bubble)
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#FFEBF0] text-zinc-700">
                          TANPA KARDUS (1.0m Bubble)
                        </span>
                      )}
                      {order.is_printed ? (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Tercetak
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFEBF0] text-[#18181B] border border-[#FF85A2]">
                          Belum Dicetak
                        </span>
                      )}
                      {order.payment_status === "PENDING_VERIFICATION" &&
                        order.status !== "CANCELLED" &&
                        order.status !== "RETURNED" && (
                          <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                            Menunggu Verifikasi
                          </span>
                        )}
                      {order.payment_status === "REJECTED" && (
                        <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-300">
                          Pembayaran Ditolak
                        </span>
                      )}
                      {order.payment_status === "APPROVED" &&
                        (order.channel === "WHATSAPP_WEB" || order.payment_proof_url) && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <ShieldCheck className="w-3 h-3" /> Pembayaran Lunas
                          </span>
                        )}
                      {order.status === "IN_PROGRESS" && (order.claimed_by_username || order.claimed_by_name) && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                          <UserCheck className="w-3 h-3" />
                          Dipacking oleh: {order.claimed_by_username || order.claimed_by_name}
                        </span>
                      )}
                      {order.packed_by_name && (
                        <span className="text-[11px] font-semibold text-zinc-600">
                          • Selesai oleh: <strong>{order.packed_by_name}</strong>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                      <span className="font-bold text-[#18181B]">
                        {order.edition_name_snapshot} × {order.quantity}
                      </span>
                      {order.total_price !== null && (
                        <span className="font-semibold text-zinc-700">
                          Total: {formatRupiah(order.total_price)}
                        </span>
                      )}
                      {order.hpp_snapshot !== null && order.hpp_snapshot > 0 && (
                        <span className="text-xs text-zinc-500">
                          HPP: {formatRupiah(order.hpp_snapshot)}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-600">
                      <p>
                        <strong>From:</strong> {order.sender_name} → <strong>To:</strong>{" "}
                        {order.recipient_name}
                        {order.courier ? ` • ${order.courier}` : ""}
                        {order.tracking_number ? ` (${order.tracking_number})` : ""}
                      </p>
                      {order.wish_card_text && (
                        <p className="truncate italic text-zinc-700">
                          Wish: &ldquo;{order.wish_card_text}&rdquo;
                        </p>
                      )}
                    </div>

                    {order.special_note && (
                      <p className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-[#18181B] text-[#FFB6C1] inline-block">
                        Instruksi Khusus: {order.special_note}
                      </p>
                    )}

                    {order.payment_status === "REJECTED" && order.payment_reject_reason && (
                      <p className="text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-700 inline-block">
                        Alasan Penolakan: {order.payment_reject_reason}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {order.deadline_at && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFF5F8] border border-[#FAD1DE] text-[#18181B]">
                          <Flame className="w-3 h-3 text-[#FF85A2]" />
                          Batas Kirim: {new Date(order.deadline_at).toLocaleDateString("id-ID")}
                        </span>
                      )}
                      {order.payment_proof_url && (
                        <button
                          type="button"
                          onClick={() => setProofLightboxOrder(order)}
                          className="inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#18181B] text-[#FFB6C1] hover:bg-black transition"
                        >
                          <ImageIcon className="w-3 h-3" />
                          Lihat Bukti Transfer
                        </button>
                      )}
                      {order.qc_photo_url && (
                        <a
                          href={order.qc_photo_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                        >
                          <Camera className="w-3 h-3" />
                          Lihat Foto QC
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-7 lg:pl-0">
                  <a
                    href={buildWaFollowUpUrl(order)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    title="Kirim update status & link cek pesanan via WhatsApp"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Kirim Info WA
                  </a>
                  <Link
                    href={`/print/wish-card/${order.id}`}
                    target="_blank"
                    onClick={() => markPrinted([order.id])}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE] text-xs font-semibold text-[#18181B]"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Wish Card
                  </Link>
                  <Link
                    href={`/print/packing-slip/${order.id}`}
                    target="_blank"
                    onClick={() => markPrinted([order.id])}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#FAD1DE] hover:bg-[#FFF5F8] text-xs font-semibold text-[#18181B]"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Slip A6
                  </Link>

                  {(order.payment_status === "PENDING_VERIFICATION" ||
                    order.payment_status === "REJECTED") &&
                    order.status !== "CANCELLED" &&
                    order.status !== "RETURNED" && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleReviewPayment(order, "APPROVE")}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-bold hover:bg-black disabled:opacity-50"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Approve Pembayaran (Lunas)
                        </button>
                        {order.payment_status === "PENDING_VERIFICATION" && (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => {
                              setRejectTarget(order);
                              setRejectReason(
                                order.payment_proof_url
                                  ? ""
                                  : "Tidak ada bukti transfer"
                              );
                            }}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 hover:bg-red-100 text-xs font-bold disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Batalkan / Tolak
                          </button>
                        )}
                      </>
                    )}

                  {order.status === "PENDING_PAYMENT" && order.payment_status === "APPROVED" && (
                    <button
                      disabled={busyId === order.id}
                      onClick={() => transitionStatus(order.id, "NEED_ASSEMBLY")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-bold hover:bg-black"
                    >
                      Lunas & Booking <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {(order.status === "NEED_ASSEMBLY" || order.status === "IN_PROGRESS") && (
                    <button
                      disabled={busyId === order.id}
                      onClick={() => transitionStatus(order.id, "READY_TO_SHIP")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF85A2] text-[#111111] text-xs font-bold hover:bg-[#F48FB1]"
                    >
                      <PackageCheck className="w-3.5 h-3.5" />
                      Selesai Packing
                    </button>
                  )}

                  {order.status === "IN_PROGRESS" && (
                    <button
                      disabled={busyId === order.id}
                      onClick={() => releaseClaimAsOwner(order.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-bold"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Reset / Lepas Claim
                    </button>
                  )}

                  {order.status === "READY_TO_SHIP" && (
                    <button
                      disabled={busyId === order.id}
                      onClick={() => transitionStatus(order.id, "SHIPPED")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181B] text-white text-xs font-bold hover:bg-black"
                    >
                      <Truck className="w-3.5 h-3.5 text-[#FFB6C1]" />
                      Tandai Dikirim
                    </button>
                  )}

                  {order.status !== "CANCELLED" &&
                    order.status !== "RETURNED" &&
                    order.payment_status !== "PENDING_VERIFICATION" && (
                      <button
                        disabled={busyId === order.id}
                        onClick={() => openReturnModal(order)}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[#FAD1DE] text-red-600 hover:bg-red-50 text-xs font-bold"
                        title="Batalkan atau Retur Pesanan"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Batal/Retur
                      </button>
                    )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Input Manual */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] max-w-lg w-full p-6 max-h-[92vh] overflow-y-auto">
            <h3 className="text-lg font-extrabold text-[#18181B] mb-3">
              Input Order Cepat (Owner)
            </h3>

            {/* AI Chat-to-Order Parser */}
            <div className="mb-4 p-3.5 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-extrabold text-[#18181B] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF85A2]" />
                  Paste Chat Order dari WA / IG
                </label>
                <button
                  type="button"
                  disabled={aiExtracting || !chatPaste.trim()}
                  onClick={extractChatOrder}
                  className="px-3 py-1.5 rounded-xl bg-[#18181B] text-[#FFB6C1] text-[11px] font-bold hover:bg-black disabled:opacity-50"
                >
                  {aiExtracting ? "Mengekstrak..." : "Ekstrak Otomatis dengan AI ✨"}
                </button>
              </div>
              <textarea
                rows={3}
                placeholder="Contoh: Kak mau pesan 1 Birthday Pink pakai kardus luar. To: Clarissa, From: Nadia, Alamat: Jl Kemang no 5 Jaksel, WA 08123456789. Ucapan: Happy Birthday! Request pita pink & tes LED ya."
                value={chatPaste}
                onChange={(e) => setChatPaste(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#FAD1DE] text-xs focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
              />
              {aiParseNotice && (
                <p className="text-[11px] font-semibold text-zinc-700">{aiParseNotice}</p>
              )}
            </div>

            <form onSubmit={submitManualOrder} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold mb-1">Pilih Edisi Hampers</label>
                  <select
                    value={manualForm.edition_id}
                    onChange={(e) => setManualForm({ ...manualForm, edition_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  >
                    {editions.map((ed) => (
                      <option key={ed.id} value={ed.id}>
                        {ed.name} (Stok: {ed.max_stock}) — {formatRupiah(ed.selling_price)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Qty Paket</label>
                  <input
                    type="number"
                    min={1}
                    value={manualForm.quantity}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, quantity: Math.max(1, Number(e.target.value)) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-[#FFEBF0] border border-[#FAD1DE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={manualForm.use_outer_box}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, use_outer_box: e.target.checked })
                  }
                  className="mt-0.5 accent-[#18181B]"
                />
                <div className="text-xs">
                  <p className="font-bold text-[#18181B]">
                    Tambah Kardus Pelapis Luar (+{formatRupiah(outerBoxFee)}/paket)
                  </p>
                  <p className="text-zinc-600 mt-0.5">
                    {manualForm.use_outer_box
                      ? "Aturan: 1 Kardus Luar + 0.3m Bubble Luar + 1 Air Pillow"
                      : "Aturan: 1.0m Bubble Luar + 1 Air Pillow"}
                  </p>
                </div>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Pengirim (From)</label>
                  <input
                    required
                    value={manualForm.sender_name}
                    onChange={(e) => setManualForm({ ...manualForm, sender_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Penerima (To)</label>
                  <input
                    required
                    value={manualForm.recipient_name}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, recipient_name: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Ekspedisi</label>
                  <input
                    value={manualForm.courier}
                    onChange={(e) => setManualForm({ ...manualForm, courier: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">No. Resi (Opsional)</label>
                  <input
                    value={manualForm.tracking_number}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, tracking_number: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Alamat Pengiriman</label>
                <input
                  value={manualForm.shipping_address}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, shipping_address: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Teks Wish Card</label>
                <textarea
                  rows={2}
                  value={manualForm.wish_card_text}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, wish_card_text: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Instruksi Khusus Packing (Opsional)
                </label>
                <input
                  placeholder="Misal: Request warna pita / tes lampu LED sebelum kirim"
                  value={manualForm.special_note}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, special_note: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">No. HP / WA Penerima</label>
                  <input
                    placeholder="0812..."
                    value={manualForm.recipient_phone}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, recipient_phone: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Tenggat Kirim / Deadline (Opsional)
                  </label>
                  <input
                    type="date"
                    value={manualForm.deadline_at}
                    onChange={(e) =>
                      setManualForm({ ...manualForm, deadline_at: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Status Awal</label>
                <select
                  value={manualForm.status}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      status: e.target.value as "PENDING_PAYMENT" | "NEED_ASSEMBLY",
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                >
                  <option value="NEED_ASSEMBLY">Masuk Antrean Packer (Booking Stok)</option>
                  <option value="PENDING_PAYMENT">Menunggu Pembayaran</option>
                </select>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#FAD1DE]">
                <div>
                  <span className="text-xs text-zinc-500">Total Tagihan</span>
                  <p className="font-extrabold text-base text-[#18181B]">
                    {formatRupiah(manualTotalPreview)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setManualOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#FAD1DE] font-semibold text-zinc-600"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] font-semibold"
                  >
                    Simpan Order
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Shopee CSV/Excel Importer */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] max-w-4xl w-full p-6 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-[#18181B] flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-[#FF85A2]" />
                  Upload CSV / Excel Shopee
                </h3>
                <p className="text-xs text-zinc-500">
                  Otomatis membaca variasi edisi, deteksi kardus pelapis, resi, & catatan wish card.
                </p>
              </div>
              <button
                type="button"
                onClick={downloadSampleShopeeCsv}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE]"
              >
                <Download className="w-3.5 h-3.5" />
                Template CSV
              </button>
            </div>

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileUpload(file);
              }}
              className="flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-dashed border-[#F48FB1] bg-[#FFF5F8] hover:bg-[#FFEBF0] transition cursor-pointer text-center"
            >
              <Upload className="w-8 h-8 text-[#FF85A2] mb-2" />
              <p className="text-sm font-bold text-[#18181B]">
                Drag & drop file export Shopee (.csv, .xlsx, .xls)
              </p>
              <p className="text-xs text-zinc-500 mt-1">atau klik untuk memilih file</p>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
            </label>

            {parsedRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold">
                    Ditemukan {parsedRows.length} pesanan siap impor:
                  </p>
                  <select
                    value={importStatus}
                    onChange={(e) =>
                      setImportStatus(e.target.value as "PENDING_PAYMENT" | "NEED_ASSEMBLY")
                    }
                    className="px-3 py-1.5 rounded-xl border border-[#FAD1DE] text-xs font-semibold"
                  >
                    <option value="NEED_ASSEMBLY">Masuk Antrean Packing & Booking Stok</option>
                    <option value="PENDING_PAYMENT">Simpan Sebagai Pending Payment</option>
                  </select>
                </div>

                <div className="overflow-x-auto border border-[#FAD1DE] rounded-xl">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#FFEBF0] text-zinc-700">
                      <tr>
                        <th className="p-2.5">No. Pesanan</th>
                        <th className="p-2.5">Penerima & Kurir</th>
                        <th className="p-2.5">Mapping Edisi</th>
                        <th className="p-2.5">Kardus Luar</th>
                        <th className="p-2.5">Wish Card</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#FAD1DE]/60">
                      {parsedRows.map((row, idx) => (
                        <tr
                          key={row.order_number}
                          className={row.already_exists ? "bg-amber-50/70 opacity-75" : ""}
                        >
                          <td className="p-2.5 font-bold">
                            {row.order_number}
                            <div className="text-[11px] font-normal text-zinc-500">
                              Qty: {row.quantity}
                            </div>
                            {row.already_exists && (
                              <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
                                Sudah ada (Dilewati)
                              </span>
                            )}
                          </td>
                          <td className="p-2.5">
                            <p className="font-semibold">{row.recipient_name}</p>
                            <p className="text-zinc-500">
                              {row.courier} {row.tracking_number}
                            </p>
                          </td>
                          <td className="p-2.5">
                            <select
                              value={row.matched_edition_id || ""}
                              onChange={(e) => {
                                const next = [...parsedRows];
                                next[idx].matched_edition_id = e.target.value;
                                setParsedRows(next);
                              }}
                              className="px-2 py-1 rounded-lg border border-[#FAD1DE]"
                            >
                              {editions.map((ed) => (
                                <option key={ed.id} value={ed.id}>
                                  {ed.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2.5">
                            <label className="inline-flex items-center gap-1.5 font-semibold">
                              <input
                                type="checkbox"
                                checked={row.detected_outer_box}
                                onChange={(e) => {
                                  const next = [...parsedRows];
                                  next[idx].detected_outer_box = e.target.checked;
                                  setParsedRows(next);
                                }}
                                className="accent-[#18181B]"
                              />
                              {row.detected_outer_box ? "Ya (+3k)" : "Tidak"}
                            </label>
                          </td>
                          <td className="p-2.5 max-w-xs truncate">{row.buyer_notes || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setImportOpen(false);
                  setParsedRows([]);
                }}
                className="px-4 py-2 rounded-xl border border-[#FAD1DE] text-sm font-semibold text-zinc-600"
              >
                Tutup
              </button>
              {parsedRows.length > 0 && (
                <button
                  disabled={importing}
                  onClick={confirmShopeeImport}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] text-sm font-bold"
                >
                  <Sparkles className="w-4 h-4" />
                  {importing ? "Mengimpor..." : `Konfirmasi Import (${parsedRows.length})`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Smart Picking List */}
      {pickingOpen && pickingData && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] max-w-2xl w-full p-6 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#18181B]">
                  Smart Picking List (NEED_ASSEMBLY)
                </h3>
                <p className="text-xs text-zinc-600 mt-0.5">
                  Rekap {pickingData.orderCount} pesanan ({pickingData.totalPackages} paket •{" "}
                  {pickingData.outerBoxCount} pakai kardus luar)
                </p>
              </div>
              <button
                onClick={() => window.print()}
                className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-bold"
              >
                <Printer className="w-3.5 h-3.5" /> Cetak List
              </button>
            </div>

            {pickingData.pickingItems.length === 0 ? (
              <p className="text-sm text-zinc-500 py-6 text-center">
                Tidak ada pesanan berstatus NEED_ASSEMBLY saat ini.
              </p>
            ) : (
              <div className="space-y-2">
                {pickingData.pickingItems.map((item) => {
                  const checked = !!checkedIds[item.raw_material_id];
                  return (
                    <label
                      key={item.raw_material_id}
                      className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition ${
                        checked
                          ? "bg-zinc-100 border-zinc-300 opacity-60 line-through"
                          : "bg-[#FFF5F8] border-[#FAD1DE]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setCheckedIds({
                              ...checkedIds,
                              [item.raw_material_id]: e.target.checked,
                            })
                          }
                          className="w-4 h-4 accent-[#18181B]"
                        />
                        <div>
                          <p className="font-bold text-sm text-[#18181B]">{item.name}</p>
                          <p className="text-[11px] text-zinc-500">
                            {item.sku_code} • {item.stock_type} • Sisa:{" "}
                            {formatQty(item.current_stock, item.unit)}
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-xl bg-[#18181B] text-[#FFB6C1] text-sm font-extrabold">
                        {formatQty(item.total_qty_needed, item.unit)}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

              <div className="flex justify-end gap-2 pt-3 border-t border-[#FAD1DE] no-print">
              <button
                onClick={() => setPickingOpen(false)}
                className="px-5 py-2 rounded-xl bg-[#18181B] text-white text-sm font-semibold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Handler Pembatalan / Retur */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] max-w-lg w-full p-6 max-h-[92vh] overflow-y-auto space-y-4">
            <div>
              <h3 className="text-lg font-extrabold text-[#18181B]">
                Batalkan / Retur Pesanan — {returnTarget.order_number}
              </h3>
              <p className="text-xs text-zinc-600 mt-0.5">
                Status saat ini: <strong>{STATUS_META[returnTarget.status].label}</strong> •{" "}
                {returnTarget.edition_name_snapshot} × {returnTarget.quantity}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setReturnMode("CANCELLED")}
                className={`py-2.5 px-3 rounded-xl font-bold border ${
                  returnMode === "CANCELLED"
                    ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
                    : "bg-white border-[#FAD1DE] text-zinc-700"
                }`}
              >
                Batalkan (CANCELLED)
              </button>
              <button
                type="button"
                onClick={() => setReturnMode("RETURNED")}
                className={`py-2.5 px-3 rounded-xl font-bold border ${
                  returnMode === "RETURNED"
                    ? "bg-[#FF85A2] text-[#111111] border-[#F48FB1]"
                    : "bg-white border-[#FAD1DE] text-zinc-700"
                }`}
              >
                Retur Barang (RETURNED)
              </button>
            </div>

            {returnTarget.status === "READY_TO_SHIP" || returnTarget.status === "SHIPPED" ? (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#18181B]">
                  Pilih item yang masih utuh untuk dikembalikan ke stok (item packing terpakai seperti bubble wrap / lakban tetap terpotong):
                </p>
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {(returnTarget.checklist_items || []).map((item) => {
                    const sel = returnSelection[item.raw_material_id] || {
                      checked: false,
                      qty: item.qty_needed,
                    };
                    return (
                      <div
                        key={item.raw_material_id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs"
                      >
                        <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={sel.checked}
                            onChange={(e) =>
                              setReturnSelection({
                                ...returnSelection,
                                [item.raw_material_id]: {
                                  ...sel,
                                  checked: e.target.checked,
                                },
                              })
                            }
                            className="w-4 h-4 accent-[#18181B]"
                          />
                          <span className="font-semibold text-[#18181B] truncate">
                            {item.name}
                          </span>
                        </label>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="number"
                            min={0}
                            max={item.qty_needed}
                            step="any"
                            disabled={!sel.checked}
                            value={sel.qty}
                            onChange={(e) =>
                              setReturnSelection({
                                ...returnSelection,
                                [item.raw_material_id]: {
                                  ...sel,
                                  qty: Number(e.target.value),
                                },
                              })
                            }
                            className="w-16 px-2 py-1 rounded-lg border border-[#FAD1DE] bg-white text-right disabled:opacity-40"
                          />
                          <span className="text-zinc-500 w-10">{item.unit}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#FFEBF0] border border-[#FAD1DE] text-xs text-[#18181B]">
                Pesanan belum dipacking selesai. Seluruh stok bahan yang sempat ter-booking akan{" "}
                <strong>otomatis dikembalikan penuh</strong> ke stok gudang dan tercatat di{" "}
                <code>stock_logs</code>.
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#FAD1DE]">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#FAD1DE] text-sm font-semibold text-zinc-600"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={busyId === returnTarget.id}
                onClick={submitReturnOrCancel}
                className="px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] text-sm font-bold disabled:opacity-50"
              >
                {busyId === returnTarget.id ? "Memproses..." : "Konfirmasi & Proses Stok"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal: Preview Bukti Transfer + Approve / Tolak */}
      {proofLightboxOrder && proofLightboxOrder.payment_proof_url && (
        <div
          onClick={() => setProofLightboxOrder(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-[#FAD1DE] max-w-lg w-full p-5 space-y-4 shadow-soft-elevated"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-base text-[#18181B]">
                  Bukti Transfer • {proofLightboxOrder.order_number}
                </h3>
                <p className="text-xs text-zinc-500">
                  {proofLightboxOrder.sender_name} → {proofLightboxOrder.recipient_name} •{" "}
                  <strong>{formatRupiah(proofLightboxOrder.total_price || 0)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProofLightboxOrder(null)}
                className="w-8 h-8 rounded-full bg-[#FFF5F8] hover:bg-[#FFEBF0] flex items-center justify-center text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] overflow-hidden max-h-[60dvh] flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={proofLightboxOrder.payment_proof_url}
                alt={`Bukti transfer ${proofLightboxOrder.order_number}`}
                className="max-h-[60dvh] w-auto object-contain"
              />
            </div>

            {(proofLightboxOrder.payment_status === "PENDING_VERIFICATION" ||
              proofLightboxOrder.payment_status === "REJECTED") && (
              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#FAD1DE]">
                {proofLightboxOrder.payment_status === "PENDING_VERIFICATION" && (
                  <button
                    type="button"
                    disabled={busyId === proofLightboxOrder.id}
                    onClick={() => {
                      const target = proofLightboxOrder;
                      setProofLightboxOrder(null);
                      setRejectTarget(target);
                      setRejectReason("");
                    }}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold hover:bg-red-100"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Batalkan / Tolak
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === proofLightboxOrder.id}
                  onClick={() => handleReviewPayment(proofLightboxOrder, "APPROVE")}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-bold hover:bg-black disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Approve Pembayaran (Lunas)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Batalkan / Tolak Pesanan */}
      {rejectTarget && (
        <div
          onClick={() => setRejectTarget(null)}
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-[#FAD1DE] max-w-md w-full p-6 space-y-4 shadow-soft-elevated"
          >
            <div>
              <h3 className="font-extrabold text-base text-[#18181B]">
                Batalkan / Tolak Pesanan • {rejectTarget.order_number}
              </h3>
              <p className="text-xs text-zinc-500 mt-1">
                Pesanan akan langsung berstatus <strong>Dibatalkan (CANCELLED)</strong> &{" "}
                <strong>REJECTED</strong> tanpa masuk antrean Tim Packer atau hitungan omzet.
                Alasan bersifat opsional:
              </p>
            </div>

            <input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Opsional: Batal order / Tidak ada bukti transfer / Indikasi penipuan"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
            />

            <div className="flex flex-wrap gap-1.5">
              {[
                "Batal order / tidak jadi beli",
                "Tidak ada bukti transfer",
                "Indikasi penipuan",
                "Dana belum masuk mutasi / bukti tidak jelas",
                "Nominal transfer tidak sesuai tagihan",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className="px-2.5 py-1 rounded-full bg-[#FFF5F8] border border-[#FAD1DE] text-[11px] font-semibold text-zinc-700 hover:border-[#FF85A2]"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#FAD1DE]">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#FAD1DE] text-xs font-semibold text-zinc-600"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={() =>
                  handleReviewPayment(
                    rejectTarget,
                    "REJECT",
                    rejectReason.trim() || "Dibatalkan / Ditolak oleh Owner"
                  )
                }
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {busyId === rejectTarget.id ? "Memproses..." : "Konfirmasi Batalkan / Tolak"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
