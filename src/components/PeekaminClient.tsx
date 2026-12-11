"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Send,
  Bot,
  MessageCircle,
  Copy,
  Check,
  RotateCcw,
  Save,
  Power,
  TrendingUp,
  AlertTriangle,
  Boxes,
  Clock,
} from "lucide-react";
import { formatRupiah } from "@/lib/bom";

interface ConsultantMessage {
  id: string;
  role: "user" | "assistant";
  message: string;
  notice?: string;
}

interface WaSimulatorMessage {
  id: string;
  role: "user" | "assistant";
  message: string;
  created_at: string;
}

interface PeekaminClientProps {
  snapshot: {
    storeName: string;
    activeEditionsCount: number;
    lowStockCount: number;
    fefoCount: number;
    revolvingCapital: number;
    activeOrderCount: number;
  };
  initialWaSettings: {
    waEnabled: boolean;
    storeInfo: string;
  };
  initialSimulatorMessages: WaSimulatorMessage[];
}

const CONSULTANT_PROMPTS = [
  "Analisis stok sisa & ide edisi baru",
  "Evaluasi margin & harga jual",
  "Ide promo & strategi scaling",
  "Prioritas belanja restock hari ini",
];

const WA_SAMPLE_PROMPTS = [
  "Halo kak, hampers yang ready apa aja ya?",
  "Kalau tambah kardus pelapis luar nambah berapa kak?",
  "Oke kak aku mau order dong, gimana caranya?",
  "Kak mau cek status paketku dong",
];

export default function PeekaminClient({
  snapshot,
  initialWaSettings,
  initialSimulatorMessages,
}: PeekaminClientProps) {
  const [activeTab, setActiveTab] = useState<"CONSULTANT" | "WA_ADMIN">("CONSULTANT");

  // Tab 1: Konsultan Bisnis State
  const [consultantMessages, setConsultantMessages] = useState<ConsultantMessage[]>([
    {
      id: "welcome-peekamin",
      role: "assistant",
      message: `Halo Owner ${snapshot.storeName}! Saya PeekaMin, asisten AI bisnis kamu. Saat ini ada ${snapshot.activeEditionsCount} edisi aktif, ${snapshot.activeOrderCount} order berjalan, dan modal berputar ${formatRupiah(snapshot.revolvingCapital)}. Mau bahas stok, margin harga jual, atau ide promo hari ini?`,
    },
  ]);
  const [consultantInput, setConsultantInput] = useState("");
  const [consultantLoading, setConsultantLoading] = useState(false);
  const consultantEndRef = useRef<HTMLDivElement>(null);

  // Tab 2: Admin WA State
  const [waEnabled, setWaEnabled] = useState(initialWaSettings.waEnabled);
  const [storeInfo, setStoreInfo] = useState(initialWaSettings.storeInfo);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("/api/webhook/whatsapp");
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const [simMessages, setSimMessages] = useState<WaSimulatorMessage[]>(initialSimulatorMessages);
  const [simInput, setSimInput] = useState("");
  const [simLoading, setSimLoading] = useState(false);
  const [simNotice, setSimNotice] = useState<string | null>(null);
  const simEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setWebhookUrl(`${window.location.origin}/api/webhook/whatsapp`);
    }
  }, []);

  useEffect(() => {
    consultantEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [consultantMessages, consultantLoading]);

  useEffect(() => {
    if (activeTab === "WA_ADMIN") {
      simEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [simMessages, simLoading, activeTab]);

  async function sendConsultantPrompt(text?: string) {
    const message = (text ?? consultantInput).trim();
    if (!message || consultantLoading) return;

    const userMsg: ConsultantMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      message,
    };
    const nextHistory = [...consultantMessages, userMsg];
    setConsultantMessages(nextHistory);
    if (!text) setConsultantInput("");
    setConsultantLoading(true);

    try {
      const res = await fetch("/api/peekamin/consultant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          history: consultantMessages
            .filter((m) => m.id !== "welcome-peekamin")
            .map((m) => ({ role: m.role, message: m.message })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghubungi PeekaMin.");

      setConsultantMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          message: data.reply,
          notice: data.usedAi ? undefined : data.notice,
        },
      ]);
    } catch (err: unknown) {
      setConsultantMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          message:
            err instanceof Error
              ? `Maaf, terjadi kendala: ${err.message}`
              : "Maaf, PeekaMin sedang sibuk. Coba sesaat lagi.",
        },
      ]);
    } finally {
      setConsultantLoading(false);
    }
  }

  async function handleCopyWebhook() {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 1800);
    } catch {
      // Abaikan jika clipboard diblokir browser
    }
  }

  async function handleSaveWaSettings(nextEnabled?: boolean) {
    const enabledToSave = typeof nextEnabled === "boolean" ? nextEnabled : waEnabled;
    if (typeof nextEnabled === "boolean") setWaEnabled(nextEnabled);
    setSavingSettings(true);
    setSettingsSavedMsg(null);

    try {
      const res = await fetch("/api/peekamin/wa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_settings",
          waEnabled: enabledToSave,
          storeInfo,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan pengaturan.");
      setSettingsSavedMsg("Pengaturan Admin WA PeekaMin tersimpan.");
      setTimeout(() => setSettingsSavedMsg(null), 2500);
    } catch (err: unknown) {
      setSettingsSavedMsg(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function sendSimulatorMessage(text?: string) {
    const message = (text ?? simInput).trim();
    if (!message || simLoading) return;

    const optimisticUser: WaSimulatorMessage = {
      id: `sim-u-${Date.now()}`,
      role: "user",
      message,
      created_at: new Date().toISOString(),
    };
    setSimMessages((prev) => [...prev, optimisticUser]);
    if (!text) setSimInput("");
    setSimLoading(true);
    setSimNotice(null);

    try {
      const res = await fetch("/api/peekamin/wa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "simulate",
          message,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim simulasi.");
      if (Array.isArray(data.messages)) {
        setSimMessages(data.messages);
      }
      if (!data.usedAi && data.notice) {
        setSimNotice(data.notice);
      }
    } catch (err: unknown) {
      setSimNotice(err instanceof Error ? err.message : "Gagal memproses chat WA.");
    } finally {
      setSimLoading(false);
    }
  }

  async function handleResetSimulator() {
    setSimLoading(true);
    setSimNotice(null);
    try {
      const res = await fetch("/api/peekamin/wa", { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal mereset obrolan simulator.");
      setSimMessages([]);
    } catch (err: unknown) {
      setSimNotice(err instanceof Error ? err.message : "Gagal reset obrolan.");
    } finally {
      setSimLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Blackpink */}
      <div className="bg-[#18181B] text-white rounded-2xl p-5 sm:p-6 border border-zinc-800 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FF85A2] to-[#F48FB1] text-[#111111] flex items-center justify-center shrink-0 shadow-md shadow-[#FF85A2]/25">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-extrabold tracking-tight">PeekaMin AI</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FF85A2]/20 text-[#FFB6C1] border border-[#FF85A2]/30">
                  Asisten Toko {snapshot.storeName}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-zinc-300 mt-1">
                Konsultan bisnis berbasis data real-time & Admin WhatsApp auto-reply natural untuk
                pembeli.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200">
              <Boxes className="w-3.5 h-3.5 text-[#FF85A2]" />
              {snapshot.activeEditionsCount} Edisi Aktif
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200">
              <TrendingUp className="w-3.5 h-3.5 text-[#FF85A2]" />
              Modal {formatRupiah(snapshot.revolvingCapital)}
            </span>
            {(snapshot.lowStockCount > 0 || snapshot.fefoCount > 0) && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF85A2]/15 border border-[#FF85A2]/30 text-xs text-[#FFB6C1] font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                {snapshot.lowStockCount} Menipis • {snapshot.fefoCount} FEFO
              </span>
            )}
          </div>
        </div>

        {/* 2 Tab Utama */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("CONSULTANT")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition ${
              activeTab === "CONSULTANT"
                ? "bg-[#FF85A2] text-[#111111] shadow-md shadow-[#FF85A2]/25"
                : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white border border-zinc-800"
            }`}
          >
            <Bot className="w-4 h-4" />
            Konsultan Bisnis PeekaBox
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("WA_ADMIN")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition ${
              activeTab === "WA_ADMIN"
                ? "bg-[#FF85A2] text-[#111111] shadow-md shadow-[#FF85A2]/25"
                : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white border border-zinc-800"
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            Admin WA PeekaMin
            <span
              className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                waEnabled ? "bg-emerald-500/20 text-emerald-300" : "bg-zinc-700 text-zinc-300"
              }`}
            >
              {waEnabled ? "ON" : "OFF"}
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: KONSULTAN BISNIS PEEKABOX */}
      {activeTab === "CONSULTANT" && (
        <div className="bg-white rounded-2xl border border-[#FAD1DE] shadow-sm overflow-hidden flex flex-col min-h-[540px]">
          {/* Quick Prompts */}
          <div className="px-4 py-3 bg-[#FFEBF0]/70 border-b border-[#FAD1DE] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-600">
                Prompt Cepat:
              </span>
              {CONSULTANT_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={consultantLoading}
                  onClick={() => sendConsultantPrompt(prompt)}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#18181B] hover:text-[#FFB6C1] text-[#18181B] border border-[#FAD1DE] text-xs font-semibold transition disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                setConsultantMessages((prev) => prev.slice(0, 1))
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-600 hover:text-[#18181B] hover:bg-white transition"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Sesi
            </button>
          </div>

          {/* Chat Thread */}
          <div className="flex-1 p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[520px] bg-[#FFF5F8]/50">
            {consultantMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-xs ${
                    msg.role === "user"
                      ? "bg-[#18181B] text-white rounded-br-sm"
                      : "bg-white text-[#18181B] border border-[#FAD1DE] rounded-bl-sm"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#D81B60] mb-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      PeekaMin Konsultan
                    </div>
                  )}
                  <p>{msg.message}</p>
                  {msg.notice && (
                    <p className="mt-2 pt-1.5 border-t border-[#FAD1DE] text-[11px] text-amber-700">
                      {msg.notice}
                    </p>
                  )}
                </div>
              </div>
            ))}

            {consultantLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-[#FAD1DE] rounded-2xl rounded-bl-sm px-4 py-3 text-xs font-semibold text-zinc-500 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#FF85A2] animate-bounce" />
                  PeekaMin sedang menganalisis data toko PeekaBox...
                </div>
              </div>
            )}
            <div ref={consultantEndRef} />
          </div>

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendConsultantPrompt();
            }}
            className="p-3 sm:p-4 bg-white border-t border-[#FAD1DE] flex items-center gap-2.5"
          >
            <input
              type="text"
              value={consultantInput}
              onChange={(e) => setConsultantInput(e.target.value)}
              placeholder="Tanya PeekaMin soal HPP, ide bundling stok berlebih, atau strategi promo..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-sm text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
            />
            <button
              type="submit"
              disabled={consultantLoading || !consultantInput.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-[#FFB6C1] text-sm font-bold transition disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: ADMIN WA PEEKAMIN */}
      {activeTab === "WA_ADMIN" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Kolom Pengaturan & Webhook */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white rounded-2xl border border-[#FAD1DE] p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-base text-[#18181B]">Status Auto-Reply WA</h2>
                  <p className="text-xs text-zinc-500">
                    Aktifkan balasan otomatis untuk pesan masuk dari WA Gateway.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => handleSaveWaSettings(!waEnabled)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                    waEnabled
                      ? "bg-[#18181B] text-[#FFB6C1]"
                      : "bg-zinc-100 text-zinc-600 border border-zinc-200"
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  {waEnabled ? "Aktif" : "Nonaktif"}
                </button>
              </div>

              <div className="pt-3 border-t border-[#FAD1DE]">
                <label className="block text-xs font-bold text-[#18181B] mb-1.5">
                  URL Webhook Siap Salin (Fonnte / Wablas / Gateway)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={webhookUrl}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs font-mono text-[#18181B]"
                  />
                  <button
                    type="button"
                    onClick={handleCopyWebhook}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-bold shrink-0"
                  >
                    {copiedWebhook ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedWebhook ? "Disalin" : "Salin"}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-500 mt-1.5">
                  Method <code className="font-mono">POST</code> JSON{" "}
                  <code className="font-mono">{`{"sender":"628...","message":"..."}`}</code> — otomatis
                  ingat 10 pesan terakhir per nomor WA.
                </p>
              </div>

              <div className="pt-3 border-t border-[#FAD1DE] space-y-2">
                <label className="block text-xs font-bold text-[#18181B]">
                  Info Tambahan Toko (Lokasi Kirim, Jam Operasional, Promo)
                </label>
                <textarea
                  rows={4}
                  value={storeInfo}
                  onChange={(e) => setStoreInfo(e.target.value)}
                  placeholder="Contoh: Kirim dari Bekasi, buka Senin-Sabtu 09.00-19.00 WIB, promo gratis pita satin pink..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-emerald-700 font-semibold">
                    {settingsSavedMsg || ""}
                  </span>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={() => handleSaveWaSettings()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF85A2] hover:bg-[#f47293] text-[#111111] text-xs font-extrabold transition disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingSettings ? "Menyimpan..." : "Simpan Pengaturan"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Kolom Simulator Chat WA Multi-Turn */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#FAD1DE] shadow-sm overflow-hidden flex flex-col min-h-[540px]">
            <div className="px-4 py-3.5 bg-[#18181B] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#FF85A2] text-[#111111] flex items-center justify-center font-extrabold text-xs">
                  PM
                </div>
                <div>
                  <p className="text-sm font-bold leading-tight">Simulator Chat WA PeekaMin</p>
                  <p className="text-[11px] text-[#FFB6C1] flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Memori 10 pesan terakhir tersimpan di database
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={simLoading}
                onClick={handleResetSimulator}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-[#FFB6C1] transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Obrolan Simulator
              </button>
            </div>

            {/* Contoh chat cepat */}
            <div className="px-4 py-2.5 bg-[#FFEBF0]/70 border-b border-[#FAD1DE] flex flex-wrap gap-1.5">
              {WA_SAMPLE_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={simLoading}
                  onClick={() => sendSimulatorMessage(q)}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#18181B] hover:text-[#FFB6C1] border border-[#FAD1DE] text-[11px] font-semibold text-[#18181B] transition"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Room chat WA */}
            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[420px] bg-[#FFF5F8]">
              {simMessages.length === 0 && (
                <div className="text-center py-12 px-4">
                  <p className="text-sm font-bold text-[#18181B]">
                    Simulator Obrolan Pembeli Masih Kosong
                  </p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Ketik pesan layaknya calon pembeli di bawah untuk mengetes respons natural
                    PeekaMin berdasarkan stok & harga nyata toko.
                  </p>
                </div>
              )}

              {simMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                      msg.role === "user"
                        ? "bg-[#18181B] text-white rounded-br-sm"
                        : "bg-white text-[#18181B] border border-[#FAD1DE] rounded-bl-sm"
                    }`}
                  >
                    <p className="text-[10px] font-bold mb-0.5 opacity-70">
                      {msg.role === "user" ? "Calon Pembeli (Simulasi)" : "PeekaMin Admin WA"}
                    </p>
                    <p className="whitespace-pre-wrap">{msg.message}</p>
                  </div>
                </div>
              ))}

              {simLoading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-[#FAD1DE] rounded-2xl px-3.5 py-2 text-xs text-zinc-500 font-semibold">
                    PeekaMin sedang mengetik...
                  </div>
                </div>
              )}
              <div ref={simEndRef} />
            </div>

            {simNotice && (
              <div className="px-4 py-1.5 bg-amber-50 border-t border-amber-200 text-[11px] text-amber-800">
                {simNotice}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendSimulatorMessage();
              }}
              className="p-3 bg-white border-t border-[#FAD1DE] flex items-center gap-2"
            >
              <input
                type="text"
                value={simInput}
                onChange={(e) => setSimInput(e.target.value)}
                placeholder="Ketik chat sebagai pembeli WA..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-sm text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
              />
              <button
                type="submit"
                disabled={simLoading || !simInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-[#FFB6C1] text-sm font-bold transition disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                Kirim
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
