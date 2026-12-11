"use client";

import React, { useState } from "react";
import { Boxes, Gift, Sparkles, AlertTriangle, TrendingUp, X, ShoppingCart, CheckCircle2 } from "lucide-react";
import InventoryClient, { type MaterialDTO, type CapexDTO } from "./InventoryClient";
import EditionsClient, { type EditionDTO } from "./EditionsClient";
import { formatQty, formatRupiah } from "@/lib/bom";
import type { UserRole } from "@/lib/rbac";

interface Props {
  role: UserRole;
  initialTab?: "STOK" | "EDISI";
  materials: MaterialDTO[];
  capex: CapexDTO[];
  editions: EditionDTO[];
}

interface AdvisorResult {
  restock_alerts: string[];
  surplus_and_fefo_notes: string[];
  edition_ideas: {
    name: string;
    concept: string;
    items: { name: string; qty: number; unit: string; estimated_cost: number }[];
    estimated_hpp: number;
    suggested_price: number;
  }[];
}

export default function InventoryHubClient({
  role,
  initialTab = "STOK",
  materials,
  capex,
  editions,
}: Props) {
  const activeEditions = editions.filter((e) => !e.is_archived);
  const [section, setSection] = useState<"STOK" | "EDISI">(initialTab);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorData, setAdvisorData] = useState<AdvisorResult | null>(null);
  const [advisorNotice, setAdvisorNotice] = useState<string | null>(null);

  // Simulasi Belanja Produksi (Shopping List Generator)
  const [simOpen, setSimOpen] = useState(false);
  const [simEditionId, setSimEditionId] = useState(activeEditions[0]?.id || "");
  const [simTargetQty, setSimTargetQty] = useState(15);

  const simEdition = activeEditions.find((e) => e.id === simEditionId) || activeEditions[0];
  const simRows = (simEdition?.items || []).map((it) => {
    const needed = Number((it.qty_needed * Math.max(1, simTargetQty)).toFixed(4));
    const current = it.raw_material.current_stock;
    const shortage = Math.max(0, Number((needed - current).toFixed(4)));
    const costPerUnit = it.raw_material.cost_price ?? 0;
    const estCost = Math.round(shortage * costPerUnit);
    return {
      id: it.raw_material.id,
      name: it.raw_material.name,
      unit: it.raw_material.unit,
      needed,
      current,
      shortage,
      estCost,
    };
  });
  const totalSimBudget = simRows.reduce((s, r) => s + r.estCost, 0);
  const itemsToBuy = simRows.filter((r) => r.shortage > 0);

  async function runAiAdvisor() {
    setAdvisorOpen(true);
    setAdvisorLoading(true);
    setAdvisorNotice(null);
    try {
      const res = await fetch("/api/ai/restock-advisor", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.advisor) {
        setAdvisorData(data.advisor);
        if (data.notice) setAdvisorNotice(data.notice);
      } else {
        setAdvisorNotice(data.error || "Gagal menganalisis stok.");
      }
    } catch {
      setAdvisorNotice("Terjadi kesalahan jaringan saat memanggil AI Advisor.");
    } finally {
      setAdvisorLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2 rounded-2xl border border-[#FAD1DE]">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSection("STOK")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition ${
              section === "STOK"
                ? "bg-[#18181B] text-[#FFB6C1]"
                : "text-zinc-600 hover:bg-[#FFEBF0]"
            }`}
          >
            <Boxes className="w-4 h-4" />
            Stok Barang &amp; Opname ({materials.length})
          </button>
          <button
            onClick={() => setSection("EDISI")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition ${
              section === "EDISI"
                ? "bg-[#18181B] text-[#FFB6C1]"
                : "text-zinc-600 hover:bg-[#FFEBF0]"
            }`}
          >
            <Gift className="w-4 h-4" />
            Edisi Hampers &amp; BOM ({activeEditions.length})
          </button>
        </div>

        {role === "OWNER" && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSimOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs sm:text-sm font-extrabold hover:bg-black transition"
            >
              <ShoppingCart className="w-4 h-4" />
              Simulasi Belanja Produksi
            </button>
            <button
              type="button"
              onClick={runAiAdvisor}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF85A2] text-[#111111] text-xs sm:text-sm font-extrabold hover:bg-[#F48FB1] transition shadow-xs"
            >
              <Sparkles className="w-4 h-4" />
              Analisis Stok Sisa &amp; Ide Edisi Baru ✨
            </button>
          </div>
        )}
      </div>

      {section === "STOK" ? (
        <InventoryClient role={role} initialMaterials={materials} initialCapex={capex} />
      ) : (
        <EditionsClient
          role={role}
          initialEditions={editions}
          materials={materials.map((m) => ({
            id: m.id,
            sku_code: m.sku_code,
            name: m.name,
            unit: m.unit,
            cost_price: m.cost_price,
            current_stock: m.current_stock,
          }))}
        />
      )}

      {/* Modal Simulasi Belanja Produksi (Shopping List Generator) */}
      {simOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#FAD1DE] max-w-2xl w-full p-6 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#18181B] flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-[#FF85A2]" />
                  Simulasi Belanja Produksi (Shopping List)
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Hitung selisih kekurangan stok gudang dan estimasi modal belanja untuk target batch baru.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSimOpen(false)}
                className="p-1.5 rounded-xl bg-[#FFEBF0] text-[#18181B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Pilih Edisi Hampers</label>
                <select
                  value={simEditionId}
                  onChange={(e) => setSimEditionId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#FAD1DE]"
                >
                  {activeEditions.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {ed.name} (Stok siap: {ed.metrics.maxStock})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Target Produksi (Paket)</label>
                <input
                  type="number"
                  min={1}
                  value={simTargetQty}
                  onChange={(e) => setSimTargetQty(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#FAD1DE] font-bold"
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#111111] text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-zinc-400">
                  Item Harus Dibeli ({itemsToBuy.length} dari {simRows.length} komponen)
                </p>
                <p className="text-xl font-extrabold text-[#FFB6C1] mt-0.5">
                  Estimasi Modal Belanja: {formatRupiah(totalSimBudget)}
                </p>
              </div>
              {itemsToBuy.length === 0 && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" /> Stok Gudang Sudah Cukup!
                </span>
              )}
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {simRows.map((row) => (
                <div
                  key={row.id}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
                    row.shortage > 0
                      ? "bg-[#FFEBF0] border-[#FF85A2]"
                      : "bg-[#FFF5F8] border-[#FAD1DE]/70 opacity-75"
                  }`}
                >
                  <div>
                    <p className="font-bold text-sm text-[#18181B]">{row.name}</p>
                    <p className="text-zinc-600">
                      Butuh: <strong>{formatQty(row.needed, row.unit)}</strong> • Di gudang:{" "}
                      {formatQty(row.current, row.unit)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {row.shortage > 0 ? (
                      <>
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-[#18181B] text-[#FFB6C1] font-extrabold">
                          Beli {formatQty(row.shortage, row.unit)}
                        </span>
                        <p className="font-bold text-[#18181B] mt-1">
                          {formatRupiah(row.estCost)}
                        </p>
                      </>
                    ) : (
                      <span className="text-emerald-700 font-bold">Cukup</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AI Smart Edition & Restock Advisor Modal */}
      {advisorOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#FAD1DE] max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#18181B] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#FF85A2]" />
                  AI Smart Edition &amp; Restock Advisor
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Rekomendasi restock dan ide paket baru dari stok berlebih &amp; item mendekati expired (FEFO).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAdvisorOpen(false)}
                className="p-1.5 rounded-xl bg-[#FFEBF0] text-[#18181B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {advisorNotice && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                {advisorNotice}
              </div>
            )}

            {advisorLoading ? (
              <div className="py-12 text-center text-sm font-semibold text-zinc-600">
                Menganalisis stok bahan baku &amp; tanggal kadaluarsa...
              </div>
            ) : advisorData ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] space-y-2">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#18181B] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-[#FF85A2]" />
                    Prioritas Restock
                  </p>
                  <ul className="list-disc pl-5 text-xs sm:text-sm text-zinc-700 space-y-1">
                    {advisorData.restock_alerts.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>

                {advisorData.surplus_and_fefo_notes.length > 0 && (
                  <div className="p-4 rounded-2xl bg-[#FFEBF0] border border-[#FAD1DE] space-y-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#18181B] flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-[#18181B]" />
                      Catatan Stok Surplus &amp; FEFO
                    </p>
                    <ul className="list-disc pl-5 text-xs sm:text-sm text-zinc-700 space-y-1">
                      {advisorData.surplus_and_fefo_notes.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-3">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-600">
                    Rekomendasi Ide Edisi Baru
                  </p>
                  {advisorData.edition_ideas.map((idea, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border-2 border-[#18181B] p-4 space-y-3 bg-white"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="font-extrabold text-base text-[#18181B]">{idea.name}</h4>
                          <p className="text-xs text-zinc-600 mt-0.5">{idea.concept}</p>
                        </div>
                        <div className="text-right">
                          <span className="inline-block px-3 py-1 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-extrabold">
                            Saran Jual: {formatRupiah(idea.suggested_price)}
                          </span>
                          <p className="text-[11px] font-semibold text-zinc-500 mt-1">
                            Estimasi HPP: {formatRupiah(idea.estimated_hpp)}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                        {idea.items.map((it, j) => (
                          <div
                            key={j}
                            className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE]"
                          >
                            <span className="font-semibold text-[#18181B] truncate pr-2">
                              {it.name}
                            </span>
                            <span className="font-bold shrink-0">
                              {it.qty} {it.unit}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
