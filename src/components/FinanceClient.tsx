"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Settings, Wallet, History, Save, Download, ShoppingBag } from "lucide-react";
import { formatQty, formatRupiah } from "@/lib/bom";
import { downloadCsv } from "@/lib/csv";

interface ExpenseDTO {
  id: string;
  title: string;
  category: string;
  amount: number;
  expense_date: string;
  notes: string | null;
}

interface StockLogDTO {
  id: string;
  change_qty: number;
  balance_after: number;
  reason: string;
  notes: string | null;
  created_at: string;
  material_name: string;
  material_unit: string;
  order_number: string | null;
}

interface PurchaseLogDTO {
  id: string;
  material_name: string;
  unit: string;
  qty_added: number;
  total_cost: number;
  unit_cost: number;
  supplier: string | null;
  purchased_by: string;
  purchased_at: string;
}

interface Props {
  summary: {
    omzet: number;
    hppUsed: number;
    totalExpenses: number;
    netProfit: number;
    totalCapex: number;
    paidOrderCount: number;
  };
  initialExpenses: ExpenseDTO[];
  stockLogs: StockLogDTO[];
  purchaseLogs?: PurchaseLogDTO[];
  initialSettings: {
    store_name: string;
    whatsapp_admin: string;
    outer_box_fee: string;
    shopee_fee_percent: string;
    reinvest_profit_percent: string;
    payment_info?: string;
    store_coming_soon?: string;
  };
}

export default function FinanceClient({
  summary,
  initialExpenses,
  stockLogs,
  purchaseLogs = [],
  initialSettings,
}: Props) {
  const router = useRouter();
  const [expenses, setExpenses] = useState<ExpenseDTO[]>(initialExpenses);
  const [expForm, setExpForm] = useState({
    title: "",
    category: "PACKING_SUPPLIES",
    amount: 0,
    expense_date: new Date().toISOString().slice(0, 10),
    notes: "",
  });
  const [settings, setSettings] = useState(initialSettings);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(expForm),
    });
    if (res.ok) {
      const data = await res.json();
      setExpenses([
        {
          ...data.expense,
          expense_date: data.expense.expense_date,
        },
        ...expenses,
      ]);
      setExpForm({
        title: "",
        category: "PACKING_SUPPLIES",
        amount: 0,
        expense_date: new Date().toISOString().slice(0, 10),
        notes: "",
      });
      router.refresh();
    }
  }

  async function deleteExpense(id: string) {
    const res = await fetch(`/api/finance/${id}`, { method: "DELETE" });
    if (res.ok) {
      setExpenses(expenses.filter((x) => x.id !== id));
      router.refresh();
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      setSavedMsg("Pengaturan toko & WhatsApp berhasil disimpan.");
      setTimeout(() => setSavedMsg(null), 3000);
      router.refresh();
    }
  }

  function exportFinanceCsv() {
    downloadCsv(
      `laporan-keuangan-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Tipe", "Tanggal", "Judul_Keterangan", "Kategori_Supplier", "Nominal_Rp"],
      [
        ["RINGKASAN", "", `Omzet (${summary.paidOrderCount} order)`, "INCOME", summary.omzet],
        ["RINGKASAN", "", "HPP Bahan Terpakai", "COGS", -summary.hppUsed],
        ["RINGKASAN", "", "Biaya Operasional Non-Bahan", "EXPENSE", -summary.totalExpenses],
        ["RINGKASAN", "", "Laba Bersih", "NET_PROFIT", summary.netProfit],
        ...expenses.map((e) => [
          "PENGELUARAN",
          new Date(e.expense_date).toLocaleDateString("id-ID"),
          e.title,
          e.category,
          -e.amount,
        ]),
        ...purchaseLogs.map((p) => [
          "KULAKAN",
          new Date(p.purchased_at).toLocaleDateString("id-ID"),
          `${p.material_name} (+${p.qty_added} ${p.unit})`,
          p.supplier || "-",
          -p.total_cost,
        ]),
      ]
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B]">
            Keuangan, Laba Bersih & Pengaturan
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Laporan Laba Bersih real-time (Omzet − HPP Bahan Terpakai − Biaya Operasional).
          </p>
        </div>
        <button
          type="button"
          onClick={exportFinanceCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-[#FAD1DE] text-[#18181B] text-xs sm:text-sm font-bold hover:bg-[#FFEBF0] transition self-start"
        >
          <Download className="w-4 h-4" />
          Export CSV Keuangan
        </button>
      </div>

      {/* P&L Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white rounded-2xl p-4 border border-[#FAD1DE]">
          <p className="text-xs font-semibold text-zinc-500">Omzet ({summary.paidOrderCount} order)</p>
          <p className="text-xl font-extrabold mt-1 text-[#18181B]">{formatRupiah(summary.omzet)}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#FAD1DE]">
          <p className="text-xs font-semibold text-zinc-500">HPP Bahan Terpakai</p>
          <p className="text-xl font-extrabold mt-1 text-[#18181B]">{formatRupiah(summary.hppUsed)}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-[#FAD1DE]">
          <p className="text-xs font-semibold text-zinc-500">Biaya Operasional</p>
          <p className="text-xl font-extrabold mt-1 text-[#18181B]">
            {formatRupiah(summary.totalExpenses)}
          </p>
        </div>
        <div className="bg-gradient-to-br from-[#141414] to-[#221a1e] text-white rounded-2xl p-4 border border-white/[0.08] shadow-soft-elevated">
          <p className="text-xs font-semibold text-[#FFB6C1]">Laba Bersih</p>
          <p className="text-xl font-extrabold mt-1 text-[#FFB6C1]">
            {formatRupiah(summary.netProfit)}
          </p>
        </div>
        <div className="bg-[#FFEBF0] rounded-2xl p-4 border border-[#FAD1DE]">
          <p className="text-xs font-semibold text-zinc-600">Total Aset Kerja (Capex)</p>
          <p className="text-xl font-extrabold mt-1 text-[#18181B]">
            {formatRupiah(summary.totalCapex)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Input Biaya Operasional + Daftar */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-[#FAD1DE] p-5 space-y-5">
          <div className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#FF85A2]" />
            <h3 className="font-bold text-base">Catat Pengeluaran Operasional Non-Bahan</h3>
          </div>

          <form onSubmit={addExpense} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-sm">
            <input
              required
              placeholder="Misal: Kertas termal / Admin Shopee"
              value={expForm.title}
              onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#FAD1DE]"
            />
            <select
              value={expForm.category}
              onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
              className="px-3 py-2 rounded-xl border border-[#FAD1DE]"
            >
              <option value="PACKING_SUPPLIES">Perlengkapan Packing</option>
              <option value="MARKETPLACE_FEE">Biaya Admin Marketplace</option>
              <option value="UTILITIES">Listrik / Internet</option>
              <option value="MARKETING">Iklan / Konten</option>
              <option value="OTHER">Lainnya</option>
            </select>
            <input
              type="number"
              required
              min={1}
              placeholder="Nominal (Rp)"
              value={expForm.amount || ""}
              onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })}
              className="px-3 py-2 rounded-xl border border-[#FAD1DE]"
            />
            <input
              type="date"
              value={expForm.expense_date}
              onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })}
              className="px-3 py-2 rounded-xl border border-[#FAD1DE]"
            />
            <input
              placeholder="Catatan singkat (opsional)"
              value={expForm.notes}
              onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#FAD1DE]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] font-bold hover:bg-black"
            >
              <Plus className="w-4 h-4" /> Catat Biaya
            </button>
          </form>

          <div className="divide-y divide-[#FAD1DE]/60">
            {expenses.map((exp) => (
              <div key={exp.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-bold text-[#18181B]">{exp.title}</p>
                  <p className="text-xs text-zinc-500">
                    {exp.category} • {new Date(exp.expense_date).toLocaleDateString("id-ID")}
                    {exp.notes ? ` • ${exp.notes}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-[#18181B]">{formatRupiah(exp.amount)}</span>
                  <button
                    onClick={() => deleteExpense(exp.id)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Store Settings */}
        <div className="bg-white rounded-2xl border border-[#FAD1DE] p-5 space-y-4 h-fit">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#FF85A2]" />
            <h3 className="font-bold text-base">Pengaturan Toko & Order Web</h3>
          </div>

          {savedMsg && (
            <div className="p-2.5 rounded-xl bg-[#FFEBF0] border border-[#FF85A2] text-xs font-semibold">
              {savedMsg}
            </div>
          )}

          <form onSubmit={saveSettings} className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-semibold mb-1">Nama Brand / Studio</label>
              <input
                value={settings.store_name}
                onChange={(e) => setSettings({ ...settings, store_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                No. WhatsApp Admin (Format 628...)
              </label>
              <input
                value={settings.whatsapp_admin}
                onChange={(e) => setSettings({ ...settings, whatsapp_admin: e.target.value })}
                placeholder="6285111375028"
                className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Biaya Add-on Kardus Pelapis Luar (Rp)
              </label>
              <input
                type="number"
                value={settings.outer_box_fee}
                onChange={(e) => setSettings({ ...settings, outer_box_fee: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Fee Shopee (%)</label>
                <input
                  type="number"
                  min={0}
                  max={99}
                  step="any"
                  value={settings.shopee_fee_percent}
                  onChange={(e) =>
                    setSettings({ ...settings, shopee_fee_percent: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Reinvest Modal (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={settings.reinvest_profit_percent}
                  onChange={(e) =>
                    setSettings({ ...settings, reinvest_profit_percent: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Info Pembayaran (Rekening / QRIS untuk Form Order)
              </label>
              <textarea
                rows={2}
                value={settings.payment_info || ""}
                onChange={(e) => setSettings({ ...settings, payment_info: e.target.value })}
                placeholder="QRIS PeekaBoox (a.n. PEEK A BOOX)"
                className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE] text-xs"
              />
            </div>
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.store_coming_soon === "true"}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    store_coming_soon: e.target.checked ? "true" : "false",
                  })
                }
                className="mt-0.5 w-4 h-4 accent-[#18181B]"
              />
              <span className="text-xs leading-snug">
                <strong className="block text-[#18181B]">Mode &ldquo;Segera Buka&rdquo;</strong>
                Katalog tetap tampil, tombol pesan nonaktif, dan API order menolak pesanan baru.
              </span>
            </label>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#18181B] text-[#FFB6C1] font-bold hover:bg-black"
            >
              <Save className="w-4 h-4" /> Simpan Pengaturan
            </button>
          </form>
        </div>
      </div>

      {/* Riwayat Belanja Kulakan (PurchaseLog) */}
      <div className="bg-white rounded-2xl border border-[#FAD1DE] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-[#FF85A2]" />
          <h3 className="font-bold text-base">Catatan Belanja Kulakan (PurchaseLog)</h3>
        </div>
        {purchaseLogs.length === 0 ? (
          <p className="text-xs text-zinc-500 py-2">
            Belum ada transaksi kulakan tercatat. Gunakan tombol &ldquo;+ Restock&rdquo; di menu Stok untuk mencatat kulakan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#FFEBF0] text-zinc-700 border-b border-[#FAD1DE]">
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3">Barang</th>
                  <th className="py-2.5 px-3">Qty Masuk</th>
                  <th className="py-2.5 px-3">Total Beli</th>
                  <th className="py-2.5 px-3">Supplier &amp; Pembeli</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FAD1DE]/50">
                {purchaseLogs.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-3 text-zinc-500">
                      {new Date(p.purchased_at).toLocaleDateString("id-ID")}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[#18181B]">
                      {p.material_name}
                    </td>
                    <td className="py-2.5 px-3 font-bold">
                      +{formatQty(p.qty_added, p.unit)}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-[#18181B]">
                      {formatRupiah(p.total_cost)}
                    </td>
                    <td className="py-2.5 px-3 text-zinc-600">
                      {p.supplier || "-"} • {p.purchased_by}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit Trail Stock Logs */}
      <div className="bg-white rounded-2xl border border-[#FAD1DE] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-[#FF85A2]" />
          <h3 className="font-bold text-base">Riwayat Mutasi Stok Terbaru (Stock Logs)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-[#FFEBF0] text-zinc-700 border-b border-[#FAD1DE]">
                <th className="py-2.5 px-3">Waktu</th>
                <th className="py-2.5 px-3">Bahan Baku</th>
                <th className="py-2.5 px-3">Mutasi</th>
                <th className="py-2.5 px-3">Saldo Akhir</th>
                <th className="py-2.5 px-3">Alasan & Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#FAD1DE]/50">
              {stockLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-3 text-zinc-500">
                    {new Date(log.created_at).toLocaleString("id-ID")}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-[#18181B]">
                    {log.material_name}
                  </td>
                  <td
                    className={`py-2.5 px-3 font-bold ${
                      log.change_qty >= 0 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {log.change_qty >= 0 ? "+" : ""}
                    {formatQty(log.change_qty, log.material_unit)}
                  </td>
                  <td className="py-2.5 px-3 font-medium">
                    {formatQty(log.balance_after, log.material_unit)}
                  </td>
                  <td className="py-2.5 px-3 text-zinc-600">
                    <span className="font-semibold">{log.reason}</span>
                    {log.order_number ? ` (${log.order_number})` : ""}
                    {log.notes ? ` — ${log.notes}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
