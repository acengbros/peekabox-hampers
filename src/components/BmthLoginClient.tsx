"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, User, Sparkles, LogIn } from "lucide-react";
import { BRAND_NAME, BRAND_SLOGAN } from "@/lib/brand";

export default function BmthLoginClient() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login gagal.");
        return;
      }

      const target = data.user?.role === "OWNER" ? "/dashboard" : "/packing";
      router.push(target);
      router.refresh();
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF5F8] flex items-center justify-center p-4 animate-peekaboox-fade-in">
      <div className="max-w-md w-full space-y-5">
        <div className="bg-gradient-to-br from-[#141414] to-[#1f191d] text-white rounded-2xl p-6 border border-white/[0.08] shadow-soft-elevated text-center">
          <div className="w-28 h-28 mx-auto mb-2 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-full.png"
              alt={BRAND_NAME}
              className="w-full h-full object-contain"
            />
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#FF85A2]/20 text-[#FFB6C1] border border-[#FF85A2]/40 mb-2">
            <Sparkles className="w-3 h-3" /> Portal Internal Staf
          </span>
          <h1 className="text-xl font-extrabold tracking-tight">{BRAND_NAME}</h1>
          <p className="text-xs text-[#FFB6C1] font-semibold mt-0.5">{BRAND_SLOGAN}</p>
          <p className="text-[11px] text-zinc-400 mt-1">
            Khusus akun Owner &amp; Tim Packer terdaftar
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white/95 backdrop-blur-md rounded-2xl border border-[#18181B]/12 p-6 space-y-4 shadow-soft-pink"
        >
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="bmth-username" className="block text-xs font-bold text-zinc-700 mb-1.5">
              Username
            </label>
            <div className="relative">
              <User aria-hidden="true" className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="bmth-username"
                required
                autoComplete="username"
                placeholder="Masukkan username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#18181B]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/50 focus:border-[#FF85A2] transition-all duration-200"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bmth-password" className="block text-xs font-bold text-zinc-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock aria-hidden="true" className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="bmth-password"
                required
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#18181B]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#ff85a2]/50 focus:border-[#FF85A2] transition-all duration-200"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-[#141414] text-[#FFB6C1] font-bold text-sm hover:bg-[#FF85A2] hover:text-[#18181B] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85A2] shadow-soft-pink transition-all duration-300 ease-silky disabled:opacity-50"
          >
            <LogIn className="w-4 h-4" />
            {loading ? "Memverifikasi..." : "Masuk Sistem"}
          </button>
        </form>
      </div>
    </div>
  );
}
