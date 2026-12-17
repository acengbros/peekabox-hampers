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
  { href: "/users", label: "Akun Tim Packing", icon: Users },
  { href: "/peekamin", label: "PeekaMin AI ✨", icon: Sparkles },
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

  const navItems = user.role === "OWNER" ? OWNER_NAV : PACKER_NAV;

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FFF5F8]">
      {/* Mobile Top Header */}
      <header className="no-print lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3 bg-[#111111] text-white border-b border-zinc-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white/5 border border-zinc-800 overflow-hidden flex items-center justify-center shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-box+cat.png"
              alt={storeName}
              className="w-full h-full object-contain scale-125"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 text-[#FFB6C1] text-xs font-bold"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar
            </button>
          ) : (
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="p-2 rounded-xl bg-white/10 text-[#FFB6C1] hover:bg-white/20 transition"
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
        } lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen flex-col justify-between bg-[#111111] text-white p-5 border-r border-zinc-800`}
      >
        <div>
          <div className="flex items-center justify-between mb-7">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/5 border border-zinc-800 overflow-hidden flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/logo-box+cat.png"
                  alt={storeName}
                  className="w-full h-full object-contain scale-125"
                />
              </div>
              <div>
                <h1 className="font-bold text-sm tracking-tight text-white">{storeName}</h1>
                <span className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FF85A2]/15 text-[#FFB6C1] border border-[#FF85A2]/30">
                  {BRAND_SLOGAN}
                </span>
              </div>
            </div>
            {mobileOpen && (
              <button
                onClick={() => setMobileOpen(false)}
                className="lg:hidden p-1.5 rounded-lg bg-white/10 text-white"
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
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? "bg-[#FF85A2] text-[#111111] font-semibold shadow-md shadow-[#FF85A2]/25"
                      : "text-zinc-300 hover:bg-white/10 hover:text-[#FFB6C1]"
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
            <div className="mt-6 pt-5 border-t border-zinc-800">
              <p className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold mb-2">
                Form Order Publik (WA/IG)
              </p>
              <Link
                href="/order/birthday-pink"
                target="_blank"
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-[#FFB6C1] hover:border-[#FF85A2]/60 transition"
              >
                <span>/order/birthday-pink</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>

        {/* User Session Card + Logout */}
        <div className="mt-6 pt-5 border-t border-zinc-800 space-y-3">
          <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FFB6C1] text-[#111111] flex items-center justify-center shrink-0">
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

          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white border border-zinc-800 transition"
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
    </div>
  );
}
