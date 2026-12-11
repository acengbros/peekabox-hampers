"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, UserCheck, UserX, KeyRound, ShieldCheck, PackageCheck } from "lucide-react";

export interface UserAccountDTO {
  id: string;
  username: string;
  full_name: string;
  role: "OWNER" | "PACKER";
  is_active: boolean;
  created_at: string;
  packed_count: number;
}

interface Props {
  currentUserId: string;
  initialUsers: UserAccountDTO[];
}

export default function UsersClient({ currentUserId, initialUsers }: Props) {
  const router = useRouter();
  const [users, setUsers] = useState<UserAccountDTO[]>(initialUsers);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccountDTO | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    username: "",
    full_name: "",
    password: "",
    role: "PACKER" as "OWNER" | "PACKER",
  });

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
    }
    router.refresh();
  }

  function openNew() {
    setEditingUser(null);
    setForm({ username: "", full_name: "", password: "", role: "PACKER" });
    setErrorMsg(null);
    setModalOpen(true);
  }

  function openEdit(u: UserAccountDTO) {
    setEditingUser(u);
    setForm({ username: u.username, full_name: u.full_name, password: "", role: u.role });
    setErrorMsg(null);
    setModalOpen(true);
  }

  async function submitUser(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const url = editingUser ? `/api/users/${editingUser.id}` : "/api/users";
    const method = editingUser ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Gagal menyimpan akun.");
      return;
    }
    setModalOpen(false);
    await refreshUsers();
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B]">
            Manajemen Akun Tim Packing
          </h2>
          <p className="text-sm text-zinc-600 mt-1">
            Buat akun pribadi untuk tiap Packer agar log barang keluar tercatat per nama staf.
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#18181B] text-white text-sm font-semibold hover:bg-black transition"
        >
          <Plus className="w-4 h-4 text-[#FFB6C1]" />
          Tambah Akun Packer
        </button>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {users.map((u) => (
          <div
            key={u.id}
            className={`bg-white rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
              u.is_active ? "border-[#FAD1DE]" : "border-zinc-200 opacity-65"
            }`}
          >
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-[#FFEBF0] text-[#18181B] flex items-center justify-center">
                    {u.role === "OWNER" ? (
                      <ShieldCheck className="w-4 h-4" />
                    ) : (
                      <PackageCheck className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-[#18181B]">{u.full_name}</h3>
                    <p className="text-xs text-zinc-500">@{u.username}</p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                    u.role === "OWNER"
                      ? "bg-[#18181B] text-[#FFB6C1]"
                      : "bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE]"
                  }`}
                >
                  {u.role}
                </span>
              </div>

              <div className="text-xs text-zinc-600 flex items-center justify-between pt-2">
                <span>Status: {u.is_active ? "Aktif" : "Nonaktif"}</span>
                <span className="font-semibold">Total Dipacking: {u.packed_count} order</span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#FAD1DE]/70 flex items-center justify-between gap-2">
              <button
                onClick={() => openEdit(u)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE] text-xs font-bold text-[#18181B]"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Edit / Reset Sandi
              </button>
              {u.id !== currentUserId && (
                <button
                  onClick={() => toggleActive(u)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border ${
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
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#FAD1DE] max-w-md w-full p-6">
            <h3 className="text-lg font-extrabold text-[#18181B] mb-4">
              {editingUser ? `Edit Akun @${editingUser.username}` : "Buat Akun Baru"}
            </h3>
            <form onSubmit={submitUser} className="space-y-3.5 text-sm">
              {!editingUser && (
                <div>
                  <label className="block text-xs font-semibold mb-1">Username Login</label>
                  <input
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="misal: packer3"
                    className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold mb-1">Nama Lengkap Staf</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="misal: Dewi (Packer 3)"
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Peran</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as "OWNER" | "PACKER" })}
                  className="w-full px-3 py-2 rounded-xl border border-[#FAD1DE]"
                >
                  <option value="PACKER">PACKER (Akses HP Gudang)</option>
                  <option value="OWNER">OWNER (Admin Utama)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {editingUser ? "Password Baru (Kosongkan jika tidak diganti)" : "Password"}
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
                  className="px-5 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] font-bold"
                >
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
