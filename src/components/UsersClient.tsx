"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  UserCheck,
  UserX,
  KeyRound,
  ShieldCheck,
  PackageCheck,
  Clock,
  ShieldAlert,
  Trash2,
} from "lucide-react";

export interface UserAccountDTO {
  id: string;
  username: string;
  full_name: string;
  role: "OWNER" | "PACKER";
  is_active: boolean;
  expires_at: string | null;
  created_by: string | null;
  is_flagged: boolean;
  flag_reason: string | null;
  created_at: string;
  packed_count: number;
}

interface Props {
  currentUserId: string;
  serverNowIso: string;
  initialUsers: UserAccountDTO[];
}

type DurationPreset = "24" | "72" | "168" | "custom" | "keep";

function toLocalDatetimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function formatWibDateTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });
}

function defaultTomorrowInput(): string {
  return toLocalDatetimeInputValue(new Date(Date.now() + 24 * 60 * 60 * 1000));
}

function currentTimestampMs(): number {
  return Date.now();
}

export default function UsersClient({ currentUserId, serverNowIso, initialUsers }: Props) {
  const router = useRouter();
  const [users, setUsers] = useState<UserAccountDTO[]>(initialUsers);
  const [nowMs, setNowMs] = useState(() => new Date(serverNowIso).getTime());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccountDTO | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    username: "",
    full_name: "",
    password: "",
    durationPreset: "24" as DurationPreset,
    customExpiresAt: "",
  });

  const userLookup = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((u) => map.set(u.id, `${u.full_name} (@${u.username})`));
    return map;
  }, [users]);

  const officialOwnerCount = useMemo(
    () => users.filter((u) => u.role === "OWNER" && u.is_active && !u.is_flagged).length,
    [users]
  );

  const flaggedUsers = useMemo(() => users.filter((u) => u.is_flagged), [users]);

  async function refreshUsers() {
    const res = await fetch("/api/users");
    if (res.ok) {
      const data = await res.json();
      setUsers(
        data.users.map(
          (u: UserAccountDTO & { _count?: { packed_orders: number } }) => ({
            ...u,
            packed_count: u._count?.packed_orders ?? 0,
          })
        )
      );
      setNowMs(currentTimestampMs());
    }
    router.refresh();
  }

  function openNew() {
    setEditingUser(null);
    setForm({
      username: "",
      full_name: "",
      password: "",
      durationPreset: "24",
      customExpiresAt: defaultTomorrowInput(),
    });
    setErrorMsg(null);
    setModalOpen(true);
  }

  function openEdit(u: UserAccountDTO) {
    const customInput =
      u.expires_at && new Date(u.expires_at).getTime() > nowMs
        ? toLocalDatetimeInputValue(new Date(u.expires_at))
        : defaultTomorrowInput();
    setEditingUser(u);
    setForm({
      username: u.username,
      full_name: u.full_name,
      password: "",
      durationPreset: "keep",
      customExpiresAt: customInput,
    });
    setErrorMsg(null);
    setModalOpen(true);
  }

  async function submitUser(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const url = editingUser ? `/api/users/${editingUser.id}` : "/api/users";
      const method = editingUser ? "PATCH" : "POST";

      const payload: Record<string, unknown> = {
        username: form.username,
        full_name: form.full_name,
        ...(form.password ? { password: form.password } : {}),
      };

      if (!editingUser) {
        if (form.durationPreset === "custom") {
          payload.expires_at = new Date(form.customExpiresAt).toISOString();
        } else {
          payload.duration_hours = Number(form.durationPreset);
        }
      } else if (editingUser.role === "PACKER" && form.durationPreset !== "keep") {
        if (form.durationPreset === "custom") {
          payload.expires_at = new Date(form.customExpiresAt).toISOString();
        } else {
          payload.extend_hours = Number(form.durationPreset);
        }
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal menyimpan akun.");
        return;
      }
      setModalOpen(false);
      await refreshUsers();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: UserAccountDTO) {
    setErrorMsg(null);
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !u.is_active }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal mengubah status akun.");
      return;
    }
    await refreshUsers();
  }

  async function revokeAndDelete(u: UserAccountDTO) {
    if (
      !window.confirm(
        `Hapus dan cabut akses akun @${u.username} (${u.full_name}) secara permanen?`
      )
    ) {
      return;
    }
    setErrorMsg(null);
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal menghapus akun.");
      return;
    }
    await refreshUsers();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B]">
              Kelola Tim Packer
            </h2>
            <span className="px-3 py-1 rounded-full bg-[#18181B] text-[#FFB6C1] text-xs font-bold">
              Owner Resmi: {officialOwnerCount} / 2 Akun
            </span>
          </div>
          <p className="text-sm text-zinc-600 mt-1">
            Buat akun pekerja harian dengan batas masa aktif otomatis. Maksimal 2 akun Owner resmi.
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#18181B] text-white text-sm font-semibold hover:bg-black transition shrink-0"
        >
          <Plus className="w-4 h-4 text-[#FFB6C1]" />
          Tambah Akun Packer
        </button>
      </div>

      {/* Alert Merah untuk Akun Terkena Flag */}
      {flaggedUsers.length > 0 && (
        <div className="rounded-2xl bg-red-50 border-2 border-red-400 p-4 sm:p-5 space-y-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-extrabold text-red-900">
                Peringatan Keamanan: {flaggedUsers.length} Akun Terkena Flag
              </h3>
              <p className="text-xs text-red-800">
                Akun berikut terdeteksi dibuat di luar otorisasi 2 Owner resmi dan telah diblokir
                otomatis dari seluruh akses dashboard. Segera cabut aksesnya.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {flaggedUsers.map((fu) => (
              <div
                key={fu.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-white border border-red-200 text-xs"
              >
                <div>
                  <p className="font-extrabold text-red-900">
                    {fu.full_name} (@{fu.username}) • {fu.role}
                  </p>
                  <p className="text-red-700 mt-0.5">
                    Alasan: {fu.flag_reason || "Akun dibuat di luar otorisasi 2 Owner"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => revokeAndDelete(fu)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus / Cabut Akses
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {users.map((u) => {
          const isPacker = u.role === "PACKER";
          const isExpired =
            isPacker && (!u.expires_at || new Date(u.expires_at).getTime() <= nowMs);
          const creatorLabel = u.created_by ? userLookup.get(u.created_by) : null;

          return (
            <div
              key={u.id}
              className={`bg-white rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                u.is_flagged
                  ? "border-red-400 bg-red-50/40"
                  : !u.is_active || isExpired
                    ? "border-zinc-200 opacity-80"
                    : "border-[#FAD1DE]"
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#FFEBF0] text-[#18181B] flex items-center justify-center shrink-0">
                      {u.role === "OWNER" ? (
                        <ShieldCheck className="w-4 h-4" />
                      ) : (
                        <PackageCheck className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-sm text-[#18181B] truncate">
                        {u.full_name}
                      </h3>
                      <p className="text-xs text-zinc-500 truncate">@{u.username}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full shrink-0 ${
                      u.role === "OWNER"
                        ? "bg-[#18181B] text-[#FFB6C1]"
                        : "bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE]"
                    }`}
                  >
                    {u.role}
                  </span>
                </div>

                {/* Status Badges */}
                <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                  {u.is_flagged ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-300">
                      <ShieldAlert className="w-3 h-3" /> Ditandai (Diblokir)
                    </span>
                  ) : isExpired ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                      <Clock className="w-3 h-3" /> Masa Aktif Berakhir
                    </span>
                  ) : !u.is_active ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-600 border border-zinc-200">
                      Nonaktif
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Aktif
                    </span>
                  )}
                </div>

                {isPacker && (
                  <div className="p-2.5 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE]/70 text-[11px] space-y-1 text-zinc-700">
                    <p className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#FF85A2] shrink-0" />
                      <span>
                        Berlaku s/d:{" "}
                        <strong className={isExpired ? "text-red-700" : "text-[#18181B]"}>
                          {u.expires_at ? formatWibDateTime(u.expires_at) : "Belum diatur"}
                        </strong>
                      </span>
                    </p>
                    <p className="text-[10px] text-zinc-500 truncate">
                      Dibuat oleh: {creatorLabel || (u.created_by ? u.created_by : "Tidak terdaftar")}
                    </p>
                  </div>
                )}

                <div className="text-xs text-zinc-600 flex items-center justify-between pt-1">
                  <span>Total Dipacking</span>
                  <span className="font-bold text-[#18181B]">{u.packed_count} order</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[#FAD1DE]/70 flex flex-wrap items-center justify-between gap-2">
                {!u.is_flagged && (
                  <button
                    onClick={() => openEdit(u)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE] text-xs font-bold text-[#18181B] transition"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {isPacker ? "Perpanjang / Edit" : "Edit Akun"}
                  </button>
                )}

                <div className="flex items-center gap-1.5 ml-auto">
                  {u.id !== currentUserId && !u.is_flagged && (
                    <button
                      onClick={() => toggleActive(u)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                        u.is_active
                          ? "border-red-200 text-red-700 hover:bg-red-50"
                          : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      {u.is_active ? (
                        <>
                          <UserX className="w-3.5 h-3.5" /> Nonaktifkan
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5" /> Aktifkan
                        </>
                      )}
                    </button>
                  )}

                  {(isPacker || u.is_flagged) && u.id !== currentUserId && (
                    <button
                      type="button"
                      onClick={() => revokeAndDelete(u)}
                      title="Hapus / Cabut Akses"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border border-red-200 text-red-700 hover:bg-red-600 hover:text-white transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {u.is_flagged ? "Cabut Akses" : "Hapus"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-[#FAD1DE] max-w-md w-full p-6 shadow-soft-elevated"
          >
            <h3 className="text-lg font-extrabold text-[#18181B] mb-1">
              {editingUser
                ? `Edit Akun @${editingUser.username}`
                : "Tambah Akun Tim Packer"}
            </h3>
            <p className="text-xs text-zinc-500 mb-4">
              {editingUser
                ? "Perbarui detail akun atau perpanjang masa aktif pekerja."
                : "Akun baru otomatis berstatus PACKER dan wajib memiliki masa aktif."}
            </p>

            {errorMsg && (
              <div className="mb-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <form onSubmit={submitUser} className="space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-semibold mb-1">Username Login</label>
                <input
                  required
                  minLength={3}
                  value={form.username}
                  onChange={(e) =>
                    setForm({ ...form, username: e.target.value.toLowerCase() })
                  }
                  placeholder="misal: packer3"
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Nama Lengkap Staf</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="misal: Dewi (Packer Harian)"
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              {(!editingUser || editingUser.role === "PACKER") && (
                <div className="p-3.5 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE] space-y-2.5">
                  <label className="block text-xs font-bold text-[#18181B]">
                    {editingUser ? "Perpanjang / Atur Masa Aktif" : "Durasi Masa Aktif *"}
                  </label>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {editingUser && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, durationPreset: "keep" })}
                        className={`col-span-2 py-2 px-3 rounded-xl font-bold border transition ${
                          form.durationPreset === "keep"
                            ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
                            : "bg-white text-zinc-700 border-[#FAD1DE]"
                        }`}
                      >
                        Pertahankan Masa Aktif Saat Ini
                      </button>
                    )}
                    {[
                      { id: "24" as const, label: editingUser ? "+1 Hari (24 Jam)" : "1 Hari (24 Jam)" },
                      { id: "72" as const, label: editingUser ? "+3 Hari" : "3 Hari" },
                      { id: "168" as const, label: editingUser ? "+7 Hari" : "7 Hari" },
                      { id: "custom" as const, label: "Custom Tanggal & Jam" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setForm({ ...form, durationPreset: opt.id })}
                        className={`py-2 px-3 rounded-xl font-bold border transition ${
                          form.durationPreset === opt.id
                            ? "bg-[#18181B] text-[#FFB6C1] border-[#18181B]"
                            : "bg-white text-zinc-700 border-[#FAD1DE] hover:border-[#FF85A2]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {form.durationPreset === "custom" && (
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                        Aktif Sampai Tanggal &amp; Jam
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={form.customExpiresAt}
                        onChange={(e) =>
                          setForm({ ...form, customExpiresAt: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#FAD1DE] text-xs font-semibold"
                      />
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1">
                  {editingUser
                    ? "Password Baru (Kosongkan jika tidak diganti)"
                    : "Password *"}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  minLength={editingUser ? undefined : 4}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min. 4 karakter"
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#FAD1DE] font-semibold text-zinc-600"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] font-bold disabled:opacity-50"
                >
                  {saving ? "Menyimpan..." : "Simpan Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
