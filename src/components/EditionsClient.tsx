"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Edit3,
  Trash2,
  Gift,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
  Archive,
  ArchiveRestore,
  CopyPlus,
  ImagePlus,
} from "lucide-react";
import { formatQty, formatRupiah } from "@/lib/bom";
import { compressImageToUpload } from "@/lib/image-compress";
import type { UserRole } from "@/lib/rbac";

interface MaterialOption {
  id: string;
  sku_code: string;
  name: string;
  unit: string;
  cost_price: number | null;
  current_stock: number;
}

export interface EditionDTO {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  video_url: string | null;
  selling_price: number;
  is_active: boolean;
  is_archived: boolean;
  items: {
    id: string;
    raw_material_id: string;
    qty_needed: number;
    raw_material: MaterialOption;
  }[];
  metrics: {
    maxStock: number;
    bottleneck: {
      sku_code: string;
      name: string;
      possible_units: number;
      current_stock: number;
      qty_needed: number;
      unit: string;
    } | null;
    hpp: number | null;
    marginAmount: number | null;
    marginPercent: number | null;
  };
}

interface Props {
  role: UserRole;
  initialEditions: EditionDTO[];
  materials: MaterialOption[];
}

export default function EditionsClient({ role, initialEditions, materials }: Props) {
  const router = useRouter();
  const owner = role === "OWNER";
  const [editions, setEditions] = useState<EditionDTO[]>(initialEditions);
  const [showArchived, setShowArchived] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    description: "",
    image_url: "",
    video_url: "",
    selling_price: 89000,
    is_active: true,
    items: [] as { raw_material_id: string; qty_needed: number }[],
  });
  const [uploadingImg, setUploadingImg] = useState(false);

  async function refresh() {
    const res = await fetch("/api/editions?include_archived=1");
    if (res.ok) {
      const data = await res.json();
      setEditions(data.editions);
    }
    router.refresh();
  }

  async function duplicateEdition(id: string) {
    setErrorMsg(null);
    setInfoMsg(null);
    const res = await fetch(`/api/editions/${id}/duplicate`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal menduplikasi edisi.");
      return;
    }
    setInfoMsg(`Edisi "${data.edition.name}" berhasil diduplikasi beserta seluruh resepnya.`);
    await refresh();
  }

  async function toggleArchive(ed: EditionDTO) {
    setErrorMsg(null);
    setInfoMsg(null);
    const res = await fetch(`/api/editions/${ed.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_archived: !ed.is_archived }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal mengubah status arsip.");
      return;
    }
    setInfoMsg(
      ed.is_archived
        ? `Edisi "${ed.name}" dipulihkan dari arsip.`
        : `Edisi "${ed.name}" diarsipkan (disembunyikan dari form order).`
    );
    await refresh();
  }

  function openNew() {
    setEditingId(null);
    setForm({
      name: "",
      slug: "",
      description: "",
      image_url: "",
      video_url: "",
      selling_price: 89000,
      is_active: true,
      items: materials[0] ? [{ raw_material_id: materials[0].id, qty_needed: 1 }] : [],
    });
    setModalOpen(true);
  }

  function openEdit(ed: EditionDTO) {
    setEditingId(ed.id);
    setForm({
      name: ed.name,
      slug: ed.slug,
      description: ed.description || "",
      image_url: ed.image_url || "",
      video_url: ed.video_url || "",
      selling_price: ed.selling_price,
      is_active: ed.is_active,
      items: ed.items.map((it) => ({
        raw_material_id: it.raw_material_id,
        qty_needed: it.qty_needed,
      })),
    });
    setModalOpen(true);
  }

  async function handleImageUpload(file: File) {
    setUploadingImg(true);
    setErrorMsg(null);
    try {
      const compressed = await compressImageToUpload(file, 800, 0.72);
      const fd = new FormData();
      fd.append("file", compressed.blob, `edition.${compressed.ext}`);
      const res = await fetch("/api/upload?folder=editions", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal unggah foto edisi.");
      setForm((prev) => ({ ...prev, image_url: data.url || compressed.dataUrl }));
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Error upload");
    } finally {
      setUploadingImg(false);
    }
  }

  function addRecipeRow() {
    const unused = materials.find((m) => !form.items.some((i) => i.raw_material_id === m.id));
    const target = unused || materials[0];
    if (!target) return;
    setForm({
      ...form,
      items: [...form.items, { raw_material_id: target.id, qty_needed: 1 }],
    });
  }

  function removeRecipeRow(idx: number) {
    setForm({
      ...form,
      items: form.items.filter((_, i) => i !== idx),
    });
  }

  function updateRecipeRow(idx: number, field: "raw_material_id" | "qty_needed", value: string | number) {
    const next = [...form.items];
    next[idx] = { ...next[idx], [field]: value };
    setForm({ ...form, items: next });
  }

  // Live preview calculations in Recipe Builder modal
  const previewHpp = form.items.reduce((sum, row) => {
    const mat = materials.find((m) => m.id === row.raw_material_id);
    return sum + (mat?.cost_price || 0) * Number(row.qty_needed || 0);
  }, 0);
  const previewMargin = form.selling_price - Math.round(previewHpp);
  const previewMarginPct =
    form.selling_price > 0 ? ((previewMargin / form.selling_price) * 100).toFixed(1) : "0";
  const previewMaxStock =
    form.items.length === 0
      ? 0
      : Math.min(
          ...form.items.map((row) => {
            const mat = materials.find((m) => m.id === row.raw_material_id);
            const q = Number(row.qty_needed || 0);
            if (!mat || q <= 0) return 0;
            return Math.floor(mat.current_stock / q);
          })
        );

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const url = editingId ? `/api/editions/${editingId}` : "/api/editions";
    const method = editingId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal menyimpan edisi.");
      return;
    }
    setModalOpen(false);
    await refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Hapus edisi hampers ini?")) return;
    setErrorMsg(null);
    const res = await fetch(`/api/editions/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal menghapus edisi.");
      return;
    }
    await refresh();
  }

  function copyPublicLink(slug: string) {
    const url = `${window.location.origin}/order/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B]">
            Manajemen Edisi & Recipe Builder (BOM)
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Stok edisi otomatis mengikuti komponen bottleneck.{" "}
            {owner && "HPP dan margin otomatis terhitung dari harga beli master bahan."}
          </p>
        </div>
        {owner && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowArchived(!showArchived)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition ${
                showArchived
                  ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
                  : "bg-white text-zinc-700 border-[#FAD1DE] hover:bg-[#FFEBF0]"
              }`}
            >
              <Archive className="w-4 h-4" />
              {showArchived
                ? "Sembunyikan Arsip"
                : `Lihat Arsip (${editions.filter((e) => e.is_archived).length})`}
            </button>
            <button
              onClick={openNew}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#18181B] text-white text-sm font-semibold hover:bg-black transition"
            >
              <Plus className="w-4 h-4 text-[#FFB6C1]" />
              Buat Edisi Baru
            </button>
          </div>
        )}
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {editions
          .filter((ed) => (showArchived ? true : !ed.is_archived))
          .map((ed) => (
          <div
            key={ed.id}
            className="bg-white rounded-2xl border border-[#FAD1DE] p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs"
          >
            <div className="space-y-4">
              {ed.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={ed.image_url}
                  alt={ed.name}
                  className="w-full h-40 object-cover rounded-xl border border-[#FAD1DE]"
                />
              )}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Gift className="w-4 h-4 text-[#FF85A2]" />
                    <h3 className="text-lg font-extrabold text-[#18181B]">{ed.name}</h3>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        ed.is_active
                          ? "bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE]"
                          : "bg-zinc-100 text-zinc-500"
                      }`}
                    >
                      {ed.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 mt-1">{ed.description || "Tanpa deskripsi"}</p>
                </div>

                <div className="text-right shrink-0">
                  <span className="inline-block px-3 py-1 rounded-xl bg-[#18181B] text-[#FFB6C1] text-sm font-extrabold">
                    Stok: {ed.metrics.maxStock}
                  </span>
                  <p className="text-[11px] text-zinc-500 mt-1">Auto-Sync</p>
                </div>
              </div>

              {/* Bottleneck Callout */}
              {ed.metrics.bottleneck && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs">
                  <AlertCircle className="w-3.5 h-3.5 text-[#FF85A2] shrink-0" />
                  <span>
                    Pembatas stok:{" "}
                    <strong className="text-[#18181B]">{ed.metrics.bottleneck.name}</strong> (sisa{" "}
                    {formatQty(ed.metrics.bottleneck.current_stock, ed.metrics.bottleneck.unit)})
                  </span>
                </div>
              )}

              {/* Pricing & Auto-HPP Strip */}
              <div
                className={`grid ${owner ? "grid-cols-3" : "grid-cols-1"} gap-2.5 p-3 rounded-xl bg-[#FFEBF0] border border-[#FAD1DE]`}
              >
                <div>
                  <p className="text-[11px] text-zinc-600">Harga Jual</p>
                  <p className="font-bold text-sm text-[#18181B]">
                    {formatRupiah(ed.selling_price)}
                  </p>
                </div>
                {owner && ed.metrics.hpp !== null && (
                  <>
                    <div>
                      <p className="text-[11px] text-zinc-600">Auto-HPP</p>
                      <p className="font-bold text-sm text-[#18181B]">
                        {formatRupiah(ed.metrics.hpp)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-zinc-600">Margin</p>
                      <p className="font-extrabold text-sm text-[#18181B]">
                        {formatRupiah(ed.metrics.marginAmount || 0)} ({ed.metrics.marginPercent}%)
                      </p>
                    </div>
                  </>
                )}
              </div>

              {/* Recipe Items */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">
                  Resep Komponen ({ed.items.length} item)
                </p>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {ed.items.map((it) => (
                    <div
                      key={it.id}
                      className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-[#FFF5F8] border border-[#FAD1DE]/70"
                    >
                      <span className="font-medium text-[#18181B]">{it.raw_material.name}</span>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-bold text-[#18181B]">
                          {formatQty(it.qty_needed, it.raw_material.unit)}
                        </span>
                        {owner && it.raw_material.cost_price !== null && (
                          <span className="text-zinc-500 w-20 text-right">
                            {formatRupiah(it.qty_needed * it.raw_material.cost_price)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-zinc-500 mt-2">
                  + Packing Luar Kondisional otomatis saat order (1.0m Bubble Wrap atau 1 Kardus Luar + 0.3m Bubble Wrap)
                </p>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="pt-3 border-t border-[#FAD1DE] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => copyPublicLink(ed.slug)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE] text-xs font-semibold text-[#18181B] transition"
                >
                  {copiedSlug === ed.slug ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Link Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Salin Link Order
                    </>
                  )}
                </button>
                <Link
                  href={`/order/${ed.slug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#FAD1DE] text-xs font-semibold hover:bg-[#FFF5F8]"
                >
                  Form <ExternalLink className="w-3 h-3" />
                </Link>
              </div>

              {owner && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => duplicateEdition(ed.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE] text-[#18181B] text-xs font-semibold"
                    title="Salin seluruh resep jadi edisi baru"
                  >
                    <CopyPlus className="w-3.5 h-3.5" /> Duplikat Edisi
                  </button>
                  <button
                    onClick={() => toggleArchive(ed)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#FAD1DE] hover:bg-[#FFF5F8] text-zinc-700 text-xs font-semibold"
                  >
                    {ed.is_archived ? (
                      <>
                        <ArchiveRestore className="w-3.5 h-3.5" /> Pulihkan
                      </>
                    ) : (
                      <>
                        <Archive className="w-3.5 h-3.5" /> Arsipkan
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => openEdit(ed)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-semibold hover:bg-black"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Resep
                  </button>
                  <button
                    onClick={() => handleDelete(ed.id)}
                    className="p-1.5 rounded-xl border border-[#FAD1DE] text-red-600 hover:bg-red-50"
                    title="Hapus Edisi"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Recipe Builder Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] max-w-2xl w-full p-6 max-h-[92vh] overflow-y-auto">
            <h3 className="text-lg font-extrabold text-[#18181B] mb-4">
              {editingId ? "Edit Resep Edisi Hampers" : "Recipe Builder — Edisi Baru"}
            </h3>
            <form onSubmit={handleSave} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Nama Edisi</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm({
                        ...form,
                        name: val,
                        slug: editingId
                          ? form.slug
                          : val
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, "-")
                              .replace(/(^-|-$)/g, ""),
                      });
                    }}
                    placeholder="Edisi Lebaran A"
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Slug URL (/order/...)</label>
                  <input
                    required
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="lebaran-a"
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Deskripsi Singkat</label>
                  <input
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Harga Jual (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.selling_price}
                    onChange={(e) => setForm({ ...form, selling_price: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold">Foto Katalog Edisi (Opsional)</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    placeholder="URL foto atau upload dari perangkat..."
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#FAD1DE] text-xs"
                  />
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE] border border-[#FAD1DE] text-xs font-bold text-[#18181B]">
                    <ImagePlus className="w-3.5 h-3.5" />
                    {uploadingImg ? "Mengunggah..." : "Upload Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold">
                  Link Video Unboxing / Preview (MP4 / URL Video, Opsional)
                </label>
                <input
                  type="url"
                  placeholder="https://.../unboxing-hampers.mp4"
                  value={form.video_url}
                  onChange={(e) => setForm({ ...form, video_url: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE] text-xs"
                />
                <p className="text-[11px] text-zinc-400">
                  Diputar otomatis di halaman order publik (jika kosong, otomatis tampilkan foto katalog).
                </p>
              </div>

              {/* Live Calculator Strip */}
              <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#111111] text-white">
                <div>
                  <p className="text-[11px] text-zinc-400">Live Auto-HPP</p>
                  <p className="font-bold text-sm">{formatRupiah(Math.round(previewHpp))}</p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Estimasi Margin</p>
                  <p className="font-bold text-sm text-[#FFB6C1]">
                    {formatRupiah(previewMargin)} ({previewMarginPct}%)
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-zinc-400">Stok Maksimal</p>
                  <p className="font-bold text-sm">{previewMaxStock} paket</p>
                </div>
              </div>

              {/* Recipe rows */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-zinc-600">
                    Komponen Bahan Baku
                  </label>
                  <button
                    type="button"
                    onClick={addRecipeRow}
                    className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-[#FFEBF0] hover:bg-[#FAD1DE] text-[#18181B]"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Bahan
                  </button>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {form.items.map((row, idx) => {
                    const mat = materials.find((m) => m.id === row.raw_material_id);
                    return (
                      <div key={idx} className="flex items-center gap-2">
                        <select
                          value={row.raw_material_id}
                          onChange={(e) => updateRecipeRow(idx, "raw_material_id", e.target.value)}
                          className="flex-1 px-3 py-2 rounded-xl border border-[#FAD1DE] text-xs"
                        >
                          {materials.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.unit}) — Stok: {m.current_stock}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0.01}
                          step="any"
                          required
                          value={row.qty_needed}
                          onChange={(e) => updateRecipeRow(idx, "qty_needed", Number(e.target.value))}
                          className="w-24 px-3 py-2 rounded-xl border border-[#FAD1DE] text-xs"
                        />
                        <span className="text-xs text-zinc-500 w-12">{mat?.unit}</span>
                        <button
                          type="button"
                          onClick={() => removeRecipeRow(idx)}
                          className="p-2 rounded-lg text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#FAD1DE]">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="rounded accent-[#FF85A2]"
                  />
                  Tampilkan di Form Order Publik
                </label>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#FAD1DE] font-semibold text-zinc-600"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] font-semibold"
                  >
                    Simpan Resep
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
