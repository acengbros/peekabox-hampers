"use client";

import React, { useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShoppingBag,
  Boxes,
  History,
  Users,
  Menu,
  X,
  ExternalLink,
  LogOut,
  ShieldCheck,
  PackageCheck,
  Calculator,
  Sparkles,
  Settings,
  KeyRound,
  CheckCircle2,
  Activity,
  HardDrive,
  QrCode,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { BRAND_NAME, BRAND_SLOGAN } from "@/lib/brand";

interface ErpShellProps {
  user: SessionUser;
  storeName?: string;
  children: React.ReactNode;
}

const OWNER_NAV = [
  { href: "/dashboard", label: "Pesanan & Packing", icon: ShoppingBag },
  { href: "/inventory", label: "Stok & Edisi Hampers", icon: Boxes },
  { href: "/kalkulator", label: "Kalkulator Bisnis", icon: Calculator },
  { href: "/audit", label: "Riwayat Keluar & Pengaturan", icon: History },
  { href: "/users", label: "Kelola Tim Packer", icon: Users },
  { href: "/activity-logs", label: "Log Aktivitas", icon: Activity },
  { href: "/archive", label: "Storage & Arsip", icon: HardDrive },
  { href: "/peekamin", label: "PeekaMin AI", icon: Sparkles },
  { href: "/wa-bot", label: "Koneksi WhatsApp Bot", icon: QrCode },
];

const PACKER_NAV = [{ href: "/packing", label: "Antrean Packing", icon: PackageCheck }];

function NavPendingIndicator({ active }: { active: boolean }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      aria-hidden
      className={`ml-auto w-2 h-2 rounded-full animate-ping ${
        active ? "bg-[#111111]" : "bg-[#FF85A2]"
      }`}
    />
  );
}

export default function ErpShell({
  user,
  storeName = BRAND_NAME,
  children,
}: ErpShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [acctFullName, setAcctFullName] = useState(user.full_name);
  const [acctUsername, setAcctUsername] = useState(user.username);
  const [acctCurrentPassword, setAcctCurrentPassword] = useState("");
  const [acctNewPassword, setAcctNewPassword] = useState("");
  const [acctSaving, setAcctSaving] = useState(false);
  const [acctError, setAcctError] = useState<string | null>(null);
  const [acctSuccess, setAcctSuccess] = useState<string | null>(null);

  const navItems = user.role === "OWNER" ? OWNER_NAV : PACKER_NAV;

  function openAccountModal() {
    setAcctFullName(user.full_name);
    setAcctUsername(user.username);
    setAcctCurrentPassword("");
    setAcctNewPassword("");
    setAcctError(null);
    setAcctSuccess(null);
    setAccountOpen(true);
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    setAcctError(null);
    setAcctSuccess(null);
    setAcctSaving(true);
    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: acctFullName,
          username: acctUsername,
          password: acctNewPassword || undefined,
          current_password: acctCurrentPassword,
          require_current_password: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAcctError(data.error || "Gagal menyimpan pengaturan akun.");
        return;
      }
      setAcctSuccess("Akun berhasil diperbarui! Perubahan langsung aktif.");
      setAcctCurrentPassword("");
      setAcctNewPassword("");
      router.refresh();
    } catch {
      setAcctError("Terjadi kesalahan jaringan.");
    } finally {
      setAcctSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFF5F8]">
      {/* Mobile Top Header */}
      <header className="no-print lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3 bg-[#141414]/95 backdrop-blur-md text-white border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.08] overflow-hidden flex items-center justify-center shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-box+cat.png"
              alt={storeName}
              className="w-full h-full object-contain p-0.5"
            />
          </div>
          <div>
            <p className="font-bold text-sm leading-tight text-white">{user.full_name}</p>
            <p className="text-[11px] text-[#FFB6C1]">
              {user.role === "OWNER" ? "Owner • Full Access" : "Packer • Tugas Packing"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {user.role === "PACKER" ? (
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[#FFB6C1] text-xs font-bold transition-all duration-200 ease-silky"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="cursor-pointer w-11 h-11 rounded-xl bg-white/[0.06] border border-white/[0.08] text-[#FFB6C1] hover:bg-white/[0.12] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-all duration-200 ease-silky"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
        </div>
      </header>

      {/* Sidebar Desktop + Owner Mobile Drawer */}
      <aside
        className={`no-print ${
          mobileOpen ? "fixed inset-0 z-50 flex" : "hidden lg:flex"
        } lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen flex-col justify-between bg-[#141414] text-white p-5 border-r border-white/[0.08]`}
      >
        <div>
          <div className="flex items-center justify-between mb-7">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/[0.04] border border-white/[0.08] overflow-hidden flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/logo-box+cat.png"
                  alt={storeName}
                  className="w-full h-full object-contain p-0.5"
                />
              </div>
              <div>
                <h1 className="font-bold text-sm tracking-tight text-white">{storeName}</h1>
                <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FF85A2]/15 text-[#FFB6C1] border border-[#FF85A2]/25">
                  {BRAND_SLOGAN}
                </span>
              </div>
            </div>
            {mobileOpen && (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu"
                className="cursor-pointer lg:hidden w-11 h-11 rounded-xl bg-white/[0.06] border border-white/[0.08] text-white hover:bg-white/[0.12] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all duration-200 ease-silky ${
                    active
                      ? "bg-[#FF85A2] text-[#141414] font-semibold shadow-soft-pink"
                      : "text-zinc-300 hover:bg-white/[0.07] hover:text-[#FFB6C1] hover:translate-x-0.5"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                  <NavPendingIndicator active={active} />
                </Link>
              );
            })}
          </nav>

          {user.role === "OWNER" && (
            <div className="mt-6 pt-5 border-t border-white/[0.08]">
              <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold mb-2">
                Form Order Publik (WA/IG)
              </p>
              <Link
                href="/order/birthday-pink"
                target="_blank"
                className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-xs text-[#FFB6C1] hover:bg-white/[0.08] hover:border-[#FF85A2]/45 transition-all duration-200 ease-silky"
              >
                <span>/order/birthday-pink</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* User Session Card + Logout */}
        <div className="mt-6 pt-5 border-t border-white/[0.08] space-y-3">
          <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#FFB6C1] text-[#141414] flex items-center justify-center shrink-0">
                {user.role === "OWNER" ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <PackageCheck className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{user.full_name}</p>
                <p className="text-[11px] text-[#FFB6C1] truncate">
                  @{user.username} • {user.role}
                </p>
              </div>
            </div>
            {user.role === "OWNER" && (
              <button
                type="button"
                onClick={openAccountModal}
                title="Pengaturan Akun"
                aria-label="Pengaturan Akun"
                className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-[#FF85A2] text-zinc-300 hover:text-[#141414] border border-white/[0.08] transition-all duration-200 ease-silky shrink-0"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.1] text-xs font-semibold text-zinc-300 hover:text-white border border-white/[0.08] active:scale-[0.98] transition-all duration-200 ease-silky"
          >
            <LogOut className="w-3.5 h-3.5" />
            {loggingOut ? "Keluar..." : "Keluar Akun"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-peekaboox-fade-in">
        {children}
      </main>

      {/* Modal Pengaturan Akun Owner */}
      {accountOpen && user.role === "OWNER" && (
        <div
          onClick={() => setAccountOpen(false)}
          className="no-print fixed inset-0 z-50 bg-[#141414]/55 backdrop-blur-sm flex items-center justify-center p-4 animate-peekaboox-backdrop"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl border border-[#FAD1DE] shadow-soft-elevated max-w-md w-full p-6 space-y-4 animate-peekaboox-modal"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#FFEBF0] text-[#141414] flex items-center justify-center">
                  <KeyRound className="w-4 h-4 text-[#FF85A2]" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#18181B]">Pengaturan Akun</h3>
                  <p className="text-[11px] text-zinc-500">
                    Ubah nama, username login, atau password akun Owner.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAccountOpen(false)}
                className="w-8 h-8 rounded-full bg-[#FFF5F8] hover:bg-[#FFEBF0] flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {acctError && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {acctError}
              </div>
            )}

            {acctSuccess && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{acctSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  required
                  value={acctFullName}
                  onChange={(e) => setAcctFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#FAD1DE] focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Username Login (/bmth)
                </label>
                <input
                  required
                  minLength={3}
                  value={acctUsername}
                  onChange={(e) => setAcctUsername(e.target.value.toLowerCase())}
                  placeholder="huruf kecil / angka / ._-"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#FAD1DE] focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Password Baru (Kosongkan jika tidak ganti)
                </label>
                <input
                  type="password"
                  minLength={4}
                  value={acctNewPassword}
                  onChange={(e) => setAcctNewPassword(e.target.value)}
                  placeholder="Min. 4 karakter"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#FAD1DE] focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                />
              </div>

              {(acctUsername.trim().toLowerCase() !== user.username || acctNewPassword.length > 0) && (
                <div className="p-3.5 rounded-2xl bg-[#FFF5F8] border border-[#FAD1DE]">
                  <label className="block text-xs font-bold text-[#18181B] mb-1">
                    Password Saat Ini (Wajib untuk konfirmasi keamanan) *
                  </label>
                  <input
                    type="password"
                    required
                    value={acctCurrentPassword}
                    onChange={(e) => setAcctCurrentPassword(e.target.value)}
                    placeholder="Masukkan password saat ini"
                    className="w-full px-3.5 py-2 rounded-xl bg-white border border-[#FAD1DE] focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/40"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAccountOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#FAD1DE] text-xs font-semibold text-zinc-600 hover:bg-[#FFF5F8]"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={acctSaving}
                  className="px-5 py-2 rounded-xl bg-[#141414] text-[#FFB6C1] text-xs font-bold hover:bg-[#27272A] disabled:opacity-50"
                >
                  {acctSaving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
