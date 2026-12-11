"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  AlertTriangle,
  CalendarClock,
  Wrench,
  PackagePlus,
  Trash2,
  Edit3,
  Gift,
  Box,
  CheckCircle2,
  AlertOctagon,
  Download,
} from "lucide-react";
import { daysUntilExpiry, formatQty, formatRupiah } from "@/lib/bom";
import { downloadCsv } from "@/lib/csv";
import type { UserRole } from "@/lib/rbac";

export interface MaterialDTO {
  id: string;
  sku_code: string;
  name: string;
  category: "PACKAGING" | "ISI_HAMPERS" | "CONSUMABLE_OPERASIONAL";
  stock_type: "FIXED" | "BULK" | "POOL";
  unit: string;
  cost_price: number | null;
  current_stock: number;
  min_stock_alert: number;
  expired_date: string | null;
  notes: string | null;
}

export interface CapexDTO {
  id: string;
  asset_code: string;
  name: string;
  quantity: number;
  purchase_price: number | null;
  purchase_date: string;
  condition: string;
  notes: string | null;
}

interface Props {
  role: UserRole;
  initialMaterials: MaterialDTO[];
  initialCapex: CapexDTO[];
}

type StockTab = "ISI_HAMPERS" | "PACKAGING" | "LOW_STOCK" | "CAPEX";

const STOCK_TYPE_BADGE: Record<string, string> = {
  FIXED: "bg-[#FFF5F8] text-[#18181B] border-[#FAD1DE]",
  BULK: "bg-[#FFEBF0] text-[#18181B] border-[#F48FB1]",
  POOL: "bg-[#18181B] text-[#FFB6C1] border-[#18181B]",
};

export default function InventoryClient({ role, initialMaterials, initialCapex }: Props) {
  const router = useRouter();
  const owner = role === "OWNER";

  const [tab, setTab] = useState<StockTab>("ISI_HAMPERS");
  const [materials, setMaterials] = useState<MaterialDTO[]>(initialMaterials);
  const [capex, setCapex] = useState<CapexDTO[]>(initialCapex);
  const [search, setSearch] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Material modal
  const [matModalOpen, setMatModalOpen] = useState(false);
  const [editingMat, setEditingMat] = useState<MaterialDTO | null>(null);
  const [matForm, setMatForm] = useState({
    sku_code: "",
    name: "",
    category: "ISI_HAMPERS" as MaterialDTO["category"],
    stock_type: "FIXED" as MaterialDTO["stock_type"],
    unit: "pcs",
    cost_price: 0,
    current_stock: 0,
    min_stock_alert: 10,
    expired_date: "",
    notes: "",
  });

  // Restock / Kulakan Modal
  const [restockTarget, setRestockTarget] = useState<MaterialDTO | null>(null);
  const [restockForm, setRestockForm] = useState({
    qty_added: 10,
    total_cost: 0,
    supplier: "",
    notes: "",
  });

  // Waste / Barang Rusak modal
  const [wasteTarget, setWasteTarget] = useState<MaterialDTO | null>(null);
  const [wasteForm, setWasteForm] = useState({
    qty_lost: 1,
    reason: "Pecah / Rusak",
    notes: "",
  });

  // Capex modal
  const [capexModalOpen, setCapexModalOpen] = useState(false);
  const [capexForm, setCapexForm] = useState({
    asset_code: "",
    name: "",
    quantity: 1,
    purchase_price: 0,
    condition: "Baik",
    notes: "",
  });

  const isiCount = materials.filter((m) => m.category === "ISI_HAMPERS").length;
  const packCount = materials.filter((m) => m.category !== "ISI_HAMPERS").length;
  const lowCount = materials.filter((m) => m.current_stock <= m.min_stock_alert).length;

  const filteredMaterials = materials.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.sku_code.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;

    if (tab === "ISI_HAMPERS") return m.category === "ISI_HAMPERS";
    if (tab === "PACKAGING") return m.category !== "ISI_HAMPERS";
    if (tab === "LOW_STOCK") return m.current_stock <= m.min_stock_alert;
    return false;
  });

  async function refreshAll() {
    const [mRes, cRes] = await Promise.all([fetch("/api/materials"), fetch("/api/capex")]);
    if (mRes.ok) {
      const mData = await mRes.json();
      setMaterials(mData.materials);
    }
    if (cRes.ok) {
      const cData = await cRes.json();
      setCapex(cData.assets);
    }
    router.refresh();
  }

  async function handleStockAdjust(m: MaterialDTO, delta: number) {
    setBusyId(m.id);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await fetch(`/api/materials/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: delta > 0 ? "RESTOCK" : "ADJUST",
          delta_qty: delta,
          notes: delta > 0 ? `Restock cepat +${delta} ${m.unit}` : `Opname ${delta} ${m.unit}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal update stok");
      setInfoMsg(
        `${m.name} berhasil di-update (${delta > 0 ? `+${delta}` : delta} ${m.unit}).`
      );
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error");
    } finally {
      setBusyId(null);
    }
  }

  function openRestockModal(m: MaterialDTO, defaultStep: number) {
    setRestockTarget(m);
    setRestockForm({
      qty_added: defaultStep,
      total_cost: Math.round(defaultStep * (m.cost_price || 0)),
      supplier: "",
      notes: "",
    });
    setErrorMsg(null);
  }

  async function submitRestockPurchase(e: React.FormEvent) {
    e.preventDefault();
    if (!restockTarget) return;
    setBusyId(restockTarget.id);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await fetch(`/api/materials/${restockTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RESTOCK",
          delta_qty: Number(restockForm.qty_added),
          total_cost: Number(restockForm.total_cost),
          supplier: restockForm.supplier,
          notes: restockForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan kulakan.");
      setInfoMsg(
        `Kulakan ${restockTarget.name} (+${restockForm.qty_added} ${restockTarget.unit}) berhasil dicatat ke PurchaseLog & harga modal rata-rata diperbarui.`
      );
      setRestockTarget(null);
      await refreshAll();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error");
    } finally {
      setBusyId(null);
    }
  }

  function exportStockOpnameCsv() {
    downloadCsv(
      `stock-opname-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "SKU",
        "Nama_Barang",
        "Kategori",
        "Tipe_Stok",
        "Satuan",
        "Stok_Sistem",
        "Batas_Min_Alert",
        "Expired_Date",
        "Stok_Fisik_Aktual",
        "Selisih",
      ],
      materials.map((m) => [
        m.sku_code,
        m.name,
        m.category,
        m.stock_type,
        m.unit,
        m.current_stock,
        m.min_stock_alert,
        m.expired_date ? m.expired_date.slice(0, 10) : "",
        "",
        "",
      ])
    );
  }

  function openWasteModal(m: MaterialDTO) {
    setWasteTarget(m);
    setWasteForm({ qty_lost: 1, reason: "Pecah / Rusak", notes: "" });
    setErrorMsg(null);
  }

  async function submitWaste(e: React.FormEvent) {
    e.preventDefault();
    if (!wasteTarget) return;
    setErrorMsg(null);
    setInfoMsg(null);
    const res = await fetch(`/api/materials/${wasteTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "WASTE",
        qty_lost: Number(wasteForm.qty_lost),
        reason: wasteForm.reason,
        notes: wasteForm.notes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal mencatat barang rusak.");
      return;
    }
    const lossText = data.adjustment?.total_loss
      ? ` Kerugian ${formatRupiah(data.adjustment.total_loss)} dicatat ke Pengeluaran Operasional.`
      : "";
    setInfoMsg(`Waste ${wasteTarget.name} (${wasteForm.qty_lost} ${wasteTarget.unit}) tercatat.${lossText}`);
    setWasteTarget(null);
    await refreshAll();
  }

  function openNewMaterial() {
    setEditingMat(null);
    setMatForm({
      sku_code: "",
      name: "",
      category: tab === "PACKAGING" ? "PACKAGING" : "ISI_HAMPERS",
      stock_type: "FIXED",
      unit: "pcs",
      cost_price: 0,
      current_stock: 0,
      min_stock_alert: 10,
      expired_date: "",
      notes: "",
    });
    setMatModalOpen(true);
  }

  function openEditMaterial(m: MaterialDTO) {
    setEditingMat(m);
    setMatForm({
      sku_code: m.sku_code,
      name: m.name,
      category: m.category,
      stock_type: m.stock_type,
      unit: m.unit,
      cost_price: m.cost_price ?? 0,
      current_stock: m.current_stock,
      min_stock_alert: m.min_stock_alert,
      expired_date: m.expired_date ? m.expired_date.slice(0, 10) : "",
      notes: m.notes ?? "",
    });
    setMatModalOpen(true);
  }

  async function submitMaterial(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const url = editingMat ? `/api/materials/${editingMat.id}` : "/api/materials";
    const method = editingMat ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...matForm,
        expired_date: matForm.expired_date ? matForm.expired_date : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal menyimpan barang.");
      return;
    }
    setMatModalOpen(false);
    await refreshAll();
  }

  async function deleteMaterial(id: string) {
    if (!confirm("Hapus barang ini?")) return;
    setErrorMsg(null);
    const res = await fetch(`/api/materials/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal menghapus barang.");
      return;
    }
    await refreshAll();
  }

  async function submitCapex(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const res = await fetch("/api/capex", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(capexForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal menyimpan aset kerja.");
      return;
    }
    setCapexModalOpen(false);
    setCapexForm({
      asset_code: "",
      name: "",
      quantity: 1,
      purchase_price: 0,
      condition: "Baik",
      notes: "",
    });
    await refreshAll();
  }

  async function deleteCapex(id: string) {
    if (!confirm("Hapus aset kerja ini?")) return;
    await fetch(`/api/capex/${id}`, { method: "DELETE" });
    await refreshAll();
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B]">
            Master Stok Barang
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Stok dipisah berdasarkan kategori agar pengecekan &amp; restock 1-klik lebih cepat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab !== "CAPEX" && (
            <button
              type="button"
              onClick={exportStockOpnameCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-[#FAD1DE] text-[#18181B] text-xs sm:text-sm font-bold hover:bg-[#FFEBF0] transition"
            >
              <Download className="w-4 h-4" />
              Export CSV Opname
            </button>
          )}
          {owner && tab !== "CAPEX" && (
            <button
              onClick={openNewMaterial}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#18181B] text-white text-sm font-semibold hover:bg-black transition"
            >
              <Plus className="w-4 h-4 text-[#FFB6C1]" />
              Tambah Barang
            </button>
          )}
          {owner && tab === "CAPEX" && (
            <button
              onClick={() => setCapexModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#18181B] text-white text-sm font-semibold hover:bg-black transition"
            >
              <Plus className="w-4 h-4 text-[#FFB6C1]" />
              Tambah Aset Kerja
            </button>
          )}
        </div>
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

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab("ISI_HAMPERS")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition ${
            tab === "ISI_HAMPERS"
              ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
              : "bg-white text-zinc-700 border-[#FAD1DE] hover:bg-[#FFEBF0]"
          }`}
        >
          <Gift className="w-4 h-4" />
          Isi Hampers ({isiCount})
        </button>

        <button
          onClick={() => setTab("PACKAGING")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition ${
            tab === "PACKAGING"
              ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
              : "bg-white text-zinc-700 border-[#FAD1DE] hover:bg-[#FFEBF0]"
          }`}
        >
          <Box className="w-4 h-4" />
          Packaging &amp; Packing ({packCount})
        </button>

        <button
          onClick={() => setTab("LOW_STOCK")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition ${
            tab === "LOW_STOCK"
              ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
              : lowCount > 0
                ? "bg-[#FFEBF0] text-[#18181B] border-[#FF85A2]"
                : "bg-white text-zinc-700 border-[#FAD1DE] hover:bg-[#FFEBF0]"
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-[#FF85A2]" />
          Stok Menipis ({lowCount})
        </button>

        <button
          onClick={() => setTab("CAPEX")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border transition ${
            tab === "CAPEX"
              ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
              : "bg-white text-zinc-700 border-[#FAD1DE] hover:bg-[#FFEBF0]"
          }`}
        >
          <Wrench className="w-4 h-4" />
          Aset Kerja ({capex.length})
        </button>
      </div>

      {tab !== "CAPEX" ? (
        <div className="space-y-4">
          {/* Instant Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama barang atau SKU secara instan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-[#FAD1DE] text-sm focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
            />
          </div>

          {/* Spacious Mobile-Friendly Cards */}
          {filteredMaterials.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#FAD1DE] p-10 text-center text-sm text-zinc-500">
              {tab === "LOW_STOCK"
                ? "Semua stok aman di atas batas minimum!"
                : "Tidak ada barang yang cocok dengan pencarian."}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredMaterials.map((m) => {
                const isLow = m.current_stock <= m.min_stock_alert;
                const expDays = daysUntilExpiry(m.expired_date);
                const isExpiring = expDays !== null && expDays <= 30;
                const step =
                  m.stock_type === "BULK" && m.unit === "gram"
                    ? 100
                    : m.stock_type === "BULK"
                      ? 5
                      : 10;

                return (
                  <div
                    key={m.id}
                    className={`bg-white rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition ${
                      isLow ? "border-[#FF85A2] bg-[#FFF5F8]/50" : "border-[#FAD1DE]"
                    }`}
                  >
                    {/* Top Row: Name + Status Badges */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-extrabold text-base text-[#18181B] leading-snug">
                          {m.name}
                        </h3>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[11px] font-medium text-zinc-500">
                            {m.sku_code}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              STOCK_TYPE_BADGE[m.stock_type]
                            }`}
                          >
                            {m.stock_type}
                          </span>
                          {owner && m.cost_price !== null && (
                            <span className="text-[11px] font-semibold text-zinc-600">
                              • {formatRupiah(m.cost_price)}/{m.unit}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Status Badge: Aman / Menipis / Expired */}
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#18181B] text-[#FFB6C1] text-[11px] font-bold">
                            <AlertTriangle className="w-3 h-3" /> Menipis
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE] text-[11px] font-bold">
                            <CheckCircle2 className="w-3 h-3 text-[#FF85A2]" /> Aman
                          </span>
                        )}

                        {expDays !== null && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              expDays <= 0
                                ? "bg-red-600 text-white"
                                : isExpiring
                                  ? "bg-[#FF85A2] text-[#111111]"
                                  : "bg-zinc-100 text-zinc-600"
                            }`}
                          >
                            <CalendarClock className="w-3 h-3" />
                            {expDays <= 0 ? "Kadaluarsa" : `Exp H-${expDays}`}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom Row: Sisa Stok + 1-Click Restock */}
                    <div className="pt-3 border-t border-[#FAD1DE]/70 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-zinc-500 font-medium">Sisa Stok</p>
                        <p className="text-lg font-black text-[#18181B] leading-tight">
                          {formatQty(m.current_stock, m.unit)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          disabled={busyId === m.id}
                          onClick={() => handleStockAdjust(m, -1)}
                          className="px-2.5 py-2 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE] text-xs font-bold text-[#18181B] transition"
                          title="Kurangi 1 (Opname)"
                        >
                          -1
                        </button>
                        <button
                          disabled={busyId === m.id}
                          onClick={() => openRestockModal(m, step)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] hover:bg-black text-xs font-extrabold transition shadow-xs"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          + Restock
                        </button>
                        {owner && (
                          <>
                            <button
                              onClick={() => openWasteModal(m)}
                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-900 text-xs font-bold"
                              title="Catat Barang Rusak / Selisih"
                            >
                              <AlertOctagon className="w-3.5 h-3.5" />
                              Rusak
                            </button>
                            <button
                              onClick={() => openEditMaterial(m)}
                              className="p-2 rounded-xl bg-white border border-[#FAD1DE] hover:bg-[#FFEBF0] text-zinc-700"
                              title="Edit Barang"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => deleteMaterial(m.id)}
                              className="p-2 rounded-xl bg-white border border-[#FAD1DE] hover:bg-red-50 text-red-600"
                              title="Hapus Barang"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[#FFEBF0] border border-[#FAD1DE] text-xs sm:text-sm text-[#18181B]">
            <strong>Catatan Sistem:</strong> Aset kerja (Capex) dicatat terpisah agar pembelian alat
            seperti lem tembak, mesin pompa air pillow, dan printer termal{" "}
            <strong>tidak masuk ke HPP per paket hampers</strong>.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {capex.map((a) => (
              <div
                key={a.id}
                className="bg-white rounded-2xl p-5 border border-[#FAD1DE] flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFEBF0] border border-[#FAD1DE]">
                      {a.asset_code}
                    </span>
                    {owner && (
                      <button
                        onClick={() => deleteCapex(a.id)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <h4 className="font-bold text-base mt-2 text-[#18181B]">{a.name}</h4>
                  <p className="text-xs text-zinc-500 mt-1">{a.notes || "Aset operasional"}</p>
                </div>
                <div className="pt-3 border-t border-[#FAD1DE]/60 flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    Qty: {a.quantity} • Kondisi: {a.condition}
                  </span>
                  {owner && a.purchase_price !== null && (
                    <span className="font-bold text-[#18181B]">
                      {formatRupiah(a.purchase_price)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Material */}
      {matModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-extrabold text-[#18181B] mb-4">
              {editingMat ? "Edit Barang" : "Tambah Barang Baru"}
            </h3>
            <form onSubmit={submitMaterial} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Kode SKU</label>
                  <input
                    required
                    disabled={!!editingMat}
                    value={matForm.sku_code}
                    onChange={(e) => setMatForm({ ...matForm, sku_code: e.target.value })}
                    placeholder="ISI-BONEKA-01"
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE] bg-[#FFF5F8] disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Satuan Terkecil</label>
                  <input
                    required
                    value={matForm.unit}
                    onChange={(e) => setMatForm({ ...matForm, unit: e.target.value })}
                    placeholder="pcs / gram / meter"
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Nama Barang</label>
                <input
                  required
                  value={matForm.name}
                  onChange={(e) => setMatForm({ ...matForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Kategori</label>
                  <select
                    value={matForm.category}
                    onChange={(e) =>
                      setMatForm({ ...matForm, category: e.target.value as MaterialDTO["category"] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  >
                    <option value="ISI_HAMPERS">Isi Hampers</option>
                    <option value="PACKAGING">Packaging</option>
                    <option value="CONSUMABLE_OPERASIONAL">Consumable Operasional</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tipe Stok</label>
                  <select
                    value={matForm.stock_type}
                    onChange={(e) =>
                      setMatForm({
                        ...matForm,
                        stock_type: e.target.value as MaterialDTO["stock_type"],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  >
                    <option value="FIXED">FIXED (Satuan)</option>
                    <option value="BULK">BULK (Curah gr/m)</option>
                    <option value="POOL">POOL (Random Group)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Harga Beli / Unit</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={matForm.cost_price}
                    onChange={(e) => setMatForm({ ...matForm, cost_price: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Stok Saat Ini</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={matForm.current_stock}
                    onChange={(e) =>
                      setMatForm({ ...matForm, current_stock: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Min Alert</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    required
                    value={matForm.min_stock_alert}
                    onChange={(e) =>
                      setMatForm({ ...matForm, min_stock_alert: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Tanggal Expired (Opsional - Khusus Makanan/Snack)
                </label>
                <input
                  type="date"
                  value={matForm.expired_date}
                  onChange={(e) => setMatForm({ ...matForm, expired_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setMatModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#FAD1DE] font-semibold text-zinc-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] font-semibold"
                >
                  Simpan Barang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Restock / Kulakan (PurchaseLog + Moving Avg Cost) */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] max-w-md w-full p-6">
            <h3 className="text-lg font-extrabold text-[#18181B] mb-1">
              Restock / Kulakan Barang
            </h3>
            <p className="text-xs text-zinc-600 mb-4">
              {restockTarget.name} • Stok saat ini:{" "}
              <strong>{formatQty(restockTarget.current_stock, restockTarget.unit)}</strong>
            </p>
            <form onSubmit={submitRestockPurchase} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Jumlah Masuk ({restockTarget.unit})
                  </label>
                  <input
                    type="number"
                    min={0.01}
                    step="any"
                    required
                    value={restockForm.qty_added}
                    onChange={(e) =>
                      setRestockForm({ ...restockForm, qty_added: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                {owner && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Total Harga Beli (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={restockForm.total_cost}
                      onChange={(e) =>
                        setRestockForm({ ...restockForm, total_cost: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Nama Toko / Supplier (Opsional)
                </label>
                <input
                  placeholder="Misal: Toko Box Jaya / Shopee Mall"
                  value={restockForm.supplier}
                  onChange={(e) => setRestockForm({ ...restockForm, supplier: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Catatan (Opsional)</label>
                <input
                  value={restockForm.notes}
                  onChange={(e) => setRestockForm({ ...restockForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              {owner && restockForm.qty_added > 0 && restockForm.total_cost > 0 && (
                <div className="p-3 rounded-xl bg-[#FFEBF0] border border-[#FAD1DE] text-xs space-y-1">
                  <div className="flex justify-between">
                    <span>Harga satuan kulakan ini:</span>
                    <strong>
                      {formatRupiah(Math.round(restockForm.total_cost / restockForm.qty_added))}/
                      {restockTarget.unit}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Rata-rata modal baru (Weighted Avg):</span>
                    <strong>
                      {formatRupiah(
                        Math.round(
                          (Math.max(0, restockTarget.current_stock) *
                            (restockTarget.cost_price || 0) +
                            restockForm.total_cost) /
                            (Math.max(0, restockTarget.current_stock) + restockForm.qty_added)
                        )
                      )}
                      /{restockTarget.unit}
                    </strong>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#FAD1DE] font-semibold text-zinc-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyId === restockTarget.id}
                  className="px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] font-bold"
                >
                  Simpan Kulakan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Waste / Barang Rusak */}
      {wasteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] max-w-md w-full p-6">
            <h3 className="text-lg font-extrabold text-[#18181B] mb-1">
              Catat Barang Rusak / Selisih (Waste)
            </h3>
            <p className="text-xs text-zinc-600 mb-4">
              {wasteTarget.name} • Sisa saat ini:{" "}
              <strong>{formatQty(wasteTarget.current_stock, wasteTarget.unit)}</strong>
            </p>
            <form onSubmit={submitWaste} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Jumlah Rusak ({wasteTarget.unit})
                  </label>
                  <input
                    type="number"
                    min={0.01}
                    step="any"
                    required
                    value={wasteForm.qty_lost}
                    onChange={(e) =>
                      setWasteForm({ ...wasteForm, qty_lost: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Alasan</label>
                  <select
                    value={wasteForm.reason}
                    onChange={(e) => setWasteForm({ ...wasteForm, reason: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  >
                    <option value="Pecah / Rusak">Pecah / Rusak</option>
                    <option value="Expired / Basi">Expired / Basi</option>
                    <option value="Selisih Opname">Selisih Opname</option>
                    <option value="Hilang">Hilang</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Keterangan Detail</label>
                <input
                  placeholder="Misal: Cermin retak saat bongkar dus"
                  value={wasteForm.notes}
                  onChange={(e) => setWasteForm({ ...wasteForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              {wasteTarget.cost_price !== null && (
                <div className="p-3 rounded-xl bg-[#FFEBF0] border border-[#FAD1DE] text-xs flex items-center justify-between">
                  <span className="font-semibold text-zinc-700">
                    Nilai Kerugian (Masuk Biaya Operasional):
                  </span>
                  <strong className="text-sm text-[#18181B]">
                    {formatRupiah(Math.round((wasteForm.qty_lost || 0) * wasteTarget.cost_price))}
                  </strong>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWasteTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#FAD1DE] font-semibold text-zinc-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] font-bold"
                >
                  Catat Kerugian &amp; Potong Stok
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Capex */}
      {capexModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] max-w-md w-full p-6">
            <h3 className="text-lg font-extrabold text-[#18181B] mb-4">Tambah Aset Kerja (Capex)</h3>
            <form onSubmit={submitCapex} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold mb-1">Kode Aset</label>
                <input
                  required
                  value={capexForm.asset_code}
                  onChange={(e) => setCapexForm({ ...capexForm, asset_code: e.target.value })}
                  placeholder="CPX-SCISSOR-01"
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Alat / Aset</label>
                <input
                  required
                  value={capexForm.name}
                  onChange={(e) => setCapexForm({ ...capexForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Jumlah</label>
                  <input
                    type="number"
                    min={1}
                    value={capexForm.quantity}
                    onChange={(e) => setCapexForm({ ...capexForm, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Harga Beli (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={capexForm.purchase_price}
                    onChange={(e) =>
                      setCapexForm({ ...capexForm, purchase_price: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Catatan</label>
                <input
                  value={capexForm.notes}
                  onChange={(e) => setCapexForm({ ...capexForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCapexModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#FAD1DE] font-semibold text-zinc-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] font-semibold"
                >
                  Simpan Aset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
