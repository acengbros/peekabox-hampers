"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  Radio,
  Search,
  UserRound,
  Settings2,
  PauseCircle,
  PlayCircle,
  QrCode,
} from "lucide-react";
import { formatRupiah } from "@/lib/bom";
import { getSupabaseBrowserClient } from "@/lib/supabase-client";
import type { WaMonitorLogItem } from "@/lib/peekamin";
import WaBotConnectionPanel from "./WaBotConnectionPanel";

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
  isOfficialOwner?: boolean;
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
    waGatewayUrl: string;
    hasWaGatewayToken: boolean;
  };
  initialSimulatorMessages: WaSimulatorMessage[];
  initialMonitorLogs: WaMonitorLogItem[];
  initialCustomerNames: Record<string, string>;
  initialPausedByPhone: Record<string, string>;
}

const CONSULTANT_PROMPTS = [
  "Analisis stok sisa & ide edisi baru PeekaBoox",
  "Evaluasi margin & harga jual PeekaBoox",
  "Ide promo Gifts that keep on giving",
  "Prioritas belanja restock hari ini",
];

const WA_SAMPLE_PROMPTS = [
  "Halo kak, hampers yang ready apa aja ya?",
  "Kalau tambah kardus pelapis luar nambah berapa kak?",
  "Oke kak aku mau order dong, gimana caranya?",
  "Kak mau cek status paketku dong",
];

function formatMonitorTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  return sameDay
    ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
}

function mergeUniqueLogs(
  prev: WaMonitorLogItem[],
  incoming: WaMonitorLogItem[]
): { next: WaMonitorLogItem[]; addedForPhones: Set<string> } {
  const existingIds = new Set(prev.map((m) => m.id));
  const addedForPhones = new Set<string>();
  const toAdd: WaMonitorLogItem[] = [];

  for (const item of incoming) {
    if (!item.id || item.sender_phone === "SIMULATOR_WA") continue;
    if (!existingIds.has(item.id)) {
      existingIds.add(item.id);
      toAdd.push(item);
      addedForPhones.add(item.sender_phone);
    }
  }

  if (toAdd.length === 0) {
    return { next: prev, addedForPhones };
  }

  const next = [...prev, ...toAdd].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  return { next, addedForPhones };
}

export default function PeekaminClient({
  isOfficialOwner = false,
  snapshot,
  initialWaSettings,
  initialSimulatorMessages,
  initialMonitorLogs,
  initialCustomerNames,
  initialPausedByPhone,
}: PeekaminClientProps) {
  // Tab Utama: Tab 1 ("Test & Pengaturan AI") vs Tab 2 ("Live Monitor Chat WA") vs Tab 3 ("Koneksi WhatsApp Bot")
  const [mainTab, setMainTab] = useState<
    "TEST_SETTINGS" | "LIVE_MONITOR" | "WA_CONNECTION"
  >("TEST_SETTINGS");
  // Sub-tab di dalam Tab 1 agar Konsultan Bisnis & Admin WA Simulator tetap rapi
  const [aiSubTab, setAiSubTab] = useState<"CONSULTANT" | "WA_ADMIN">("CONSULTANT");

  // --- TAB 1A: KONSULTAN BISNIS ---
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

  // --- TAB 1B: PENGATURAN & SIMULATOR WA ---
  const [waEnabled, setWaEnabled] = useState(initialWaSettings.waEnabled);
  const [storeInfo, setStoreInfo] = useState(initialWaSettings.storeInfo);
  const [waGatewayUrl, setWaGatewayUrl] = useState(initialWaSettings.waGatewayUrl);
  const [waGatewayToken, setWaGatewayToken] = useState("");
  const [hasGatewayToken, setHasGatewayToken] = useState(initialWaSettings.hasWaGatewayToken);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("/api/webhook/whatsapp");
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const [simMessages, setSimMessages] = useState<WaSimulatorMessage[]>(initialSimulatorMessages);
  const [simInput, setSimInput] = useState("");
  const [simLoading, setSimLoading] = useState(false);
  const [simNotice, setSimNotice] = useState<string | null>(null);
  const simEndRef = useRef<HTMLDivElement>(null);

  // --- TAB 2: LIVE MONITOR CHAT WA (SILENT REALTIME + POLLING FALLBACK) ---
  const [monitorLogs, setMonitorLogs] = useState<WaMonitorLogItem[]>(initialMonitorLogs);
  const [customerNames, setCustomerNames] =
    useState<Record<string, string>>(initialCustomerNames);
  const [pausedByPhone, setPausedByPhone] =
    useState<Record<string, string>>(initialPausedByPhone);
  const [togglingPause, setTogglingPause] = useState(false);
  const [monitorSearch, setMonitorSearch] = useState("");
  const [selectedPhone, setSelectedPhone] = useState<string | null>(() => {
    if (initialMonitorLogs.length === 0) return null;
    const latest = initialMonitorLogs[initialMonitorLogs.length - 1];
    return latest.sender_phone;
  });
  const [manualInput, setManualInput] = useState("");
  const [manualSending, setManualSending] = useState(false);
  const [manualNotice, setManualNotice] = useState<string | null>(null);
  const [realtimeMode, setRealtimeMode] = useState<"realtime" | "polling">("polling");

  const monitorLogsRef = useRef<WaMonitorLogItem[]>(initialMonitorLogs);
  const selectedPhoneRef = useRef<string | null>(selectedPhone);
  const monitorEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    monitorLogsRef.current = monitorLogs;
  }, [monitorLogs]);

  useEffect(() => {
    selectedPhoneRef.current = selectedPhone;
  }, [selectedPhone]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setWebhookUrl(`${window.location.origin}/api/webhook/whatsapp`);
    }
  }, []);

  useEffect(() => {
    consultantEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [consultantMessages, consultantLoading]);

  useEffect(() => {
    if (mainTab === "TEST_SETTINGS" && aiSubTab === "WA_ADMIN") {
      simEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [simMessages, simLoading, mainTab, aiSubTab]);

  // Daftar thread customer di Kolom Kiri (diurutkan dari pesan paling baru)
  const customerThreads = useMemo(() => {
    const map = new Map<
      string,
      {
        phone: string;
        displayName: string;
        lastMessage: string;
        lastAt: string;
        count: number;
      }
    >();

    for (const log of monitorLogs) {
      if (log.sender_phone === "SIMULATOR_WA") continue;
      const tail = log.sender_phone.slice(-8);
      const knownName = customerNames[tail];
      const existing = map.get(log.sender_phone);
      if (!existing) {
        map.set(log.sender_phone, {
          phone: log.sender_phone,
          displayName: knownName ? `${knownName} (${log.sender_phone})` : log.sender_phone,
          lastMessage: log.message,
          lastAt: log.created_at,
          count: 1,
        });
      } else {
        existing.count += 1;
        if (new Date(log.created_at).getTime() >= new Date(existing.lastAt).getTime()) {
          existing.lastMessage = log.message;
          existing.lastAt = log.created_at;
        }
      }
    }

    const q = monitorSearch.trim().toLowerCase();
    return Array.from(map.values())
      .filter(
        (t) =>
          !q ||
          t.phone.toLowerCase().includes(q) ||
          t.displayName.toLowerCase().includes(q) ||
          t.lastMessage.toLowerCase().includes(q)
      )
      .sort((a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime());
  }, [monitorLogs, customerNames, monitorSearch]);

  const activeThreadMessages = useMemo(() => {
    if (!selectedPhone) return [];
    return monitorLogs.filter((m) => m.sender_phone === selectedPhone);
  }, [monitorLogs, selectedPhone]);

  // Auto-select customer pertama jika belum ada yang dipilih saat ada chat masuk
  useEffect(() => {
    if (!selectedPhone && customerThreads.length > 0) {
      setSelectedPhone(customerThreads[0].phone);
    }
  }, [selectedPhone, customerThreads]);

  // Supabase Realtime subscription (`INSERT` pada `wa_chat_logs`) + Silent Polling fallback 4 detik
  useEffect(() => {
    if (mainTab !== "LIVE_MONITOR") return;

    let active = true;

    const applyIncomingLogs = (incoming: WaMonitorLogItem[]) => {
      if (!active || incoming.length === 0) return;
      const { next, addedForPhones } = mergeUniqueLogs(monitorLogsRef.current, incoming);
      if (next !== monitorLogsRef.current) {
        monitorLogsRef.current = next;
        setMonitorLogs(next);
        if (selectedPhoneRef.current && addedForPhones.has(selectedPhoneRef.current)) {
          requestAnimationFrame(() => {
            monitorEndRef.current?.scrollIntoView({ behavior: "smooth" });
          });
        }
      }
    };

    // 1. Supabase Realtime listener
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      ? supabase
          .channel("peekamin-wa-chat-logs")
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "wa_chat_logs" },
            (payload) => {
              const row = payload.new as Partial<WaMonitorLogItem> | null;
              if (!row?.id || !row.sender_phone || !row.message || !row.created_at) return;
              applyIncomingLogs([
                {
                  id: String(row.id),
                  sender_phone: String(row.sender_phone),
                  role:
                    row.role === "admin"
                      ? "admin"
                      : row.role === "assistant"
                        ? "assistant"
                        : "user",
                  message: String(row.message),
                  created_at: String(row.created_at),
                },
              ]);
            }
          )
          .subscribe((status) => {
            if (!active) return;
            setRealtimeMode(status === "SUBSCRIBED" ? "realtime" : "polling");
          })
      : null;

    // 2. Fallback silent background polling setiap 4 detik (tanpa flicker / spinner)
    const interval = setInterval(async () => {
      if (!active) return;
      try {
        const currentLogs = monitorLogsRef.current;
        const lastIso = currentLogs.length
          ? new Date(
              new Date(currentLogs[currentLogs.length - 1].created_at).getTime() - 5000
            ).toISOString()
          : undefined;
        const url = lastIso
          ? `/api/peekamin/monitor?since=${encodeURIComponent(lastIso)}`
          : "/api/peekamin/monitor";
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          logs?: WaMonitorLogItem[];
          customerNames?: Record<string, string>;
          pausedUntilByPhone?: Record<string, string>;
        };
        if (data.customerNames && Object.keys(data.customerNames).length > 0) {
          setCustomerNames((prev) => ({ ...prev, ...data.customerNames }));
        }
        if (data.pausedUntilByPhone) {
          setPausedByPhone(data.pausedUntilByPhone);
        }
        if (Array.isArray(data.logs) && data.logs.length > 0) {
          applyIncomingLogs(data.logs);
        }
      } catch {
        // Silent ignore agar UI tidak terganggu
      }
    }, 4000);

    return () => {
      active = false;
      clearInterval(interval);
      if (supabase && channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [mainTab]);

  // --- ACTIONS TAB 1 ---
  async function sendConsultantPrompt(text?: string) {
    const message = (text ?? consultantInput).trim();
    if (!message || consultantLoading) return;

    const userMsg: ConsultantMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      message,
    };
    setConsultantMessages((prev) => [...prev, userMsg]);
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
      // Abaikan jika clipboard diblokir
    }
  }

  async function handleSaveWaSettings(nextEnabled?: boolean) {
    const enabledToSave = typeof nextEnabled === "boolean" ? nextEnabled : waEnabled;
    if (typeof nextEnabled === "boolean") setWaEnabled(nextEnabled);
    setSavingSettings(true);
    setSettingsSavedMsg(null);

    try {
      const bodyPayload: Record<string, unknown> = {
        action: "save_settings",
        waEnabled: enabledToSave,
        storeInfo,
        waGatewayUrl,
      };
      if (waGatewayToken.trim()) {
        bodyPayload.waGatewayToken = waGatewayToken.trim();
      }

      const res = await fetch("/api/peekamin/wa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan pengaturan.");
      if (waGatewayToken.trim()) {
        setHasGatewayToken(true);
        setWaGatewayToken("");
      }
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

  // --- ACTION TAB 2: AMBIL ALIH / BALAS MANUAL ---
  async function handleSendManualReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPhone || !manualInput.trim() || manualSending) return;

    const text = manualInput.trim();
    setManualSending(true);
    setManualNotice(null);

    try {
      const res = await fetch("/api/peekamin/monitor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender_phone: selectedPhone,
          message: text,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim pesan.");

      if (data.item) {
        const { next } = mergeUniqueLogs(monitorLogsRef.current, [data.item]);
        monitorLogsRef.current = next;
        setMonitorLogs(next);
        requestAnimationFrame(() => {
          monitorEndRef.current?.scrollIntoView({ behavior: "smooth" });
        });
      }
      if (data.pausedUntil) {
        setPausedByPhone((prev) => ({ ...prev, [selectedPhone]: data.pausedUntil }));
      }
      setManualInput("");
      if (!data.gatewaySent && data.notice) {
        setManualNotice(data.notice);
      }
    } catch (err: unknown) {
      setManualNotice(err instanceof Error ? err.message : "Gagal balas manual.");
    } finally {
      setManualSending(false);
    }
  }

  async function handleToggleBotPause(phone: string, pauseAction: "pause_1h" | "resume") {
    setTogglingPause(true);
    setManualNotice(null);
    try {
      const res = await fetch("/api/peekamin/monitor", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender_phone: phone, action: pauseAction }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengubah status bot.");
      setPausedByPhone((prev) => {
        const next = { ...prev };
        if (data.pausedUntil) {
          next[phone] = data.pausedUntil;
        } else {
          delete next[phone];
        }
        return next;
      });
    } catch (err: unknown) {
      setManualNotice(err instanceof Error ? err.message : "Gagal update status bot.");
    } finally {
      setTogglingPause(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Blackpink + Tab Utama */}
      <div className="bg-[#141414] text-white rounded-2xl p-5 sm:p-6 border border-white/[0.08] shadow-soft-elevated">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FF85A2] to-[#F48FB1] text-[#141414] flex items-center justify-center shrink-0 shadow-soft-pink">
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
                Gifts that keep on giving — konsultan bisnis real-time, simulasi & pengaturan
                admin WA {snapshot.storeName}, serta live monitor percakapan pembeli.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-200">
              <Boxes className="w-3.5 h-3.5 text-[#FF85A2]" />
              {snapshot.activeEditionsCount} Edisi Aktif
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-200">
              <TrendingUp className="w-3.5 h-3.5 text-[#FF85A2]" />
              Modal {formatRupiah(snapshot.revolvingCapital)}
            </span>
            {(snapshot.lowStockCount > 0 || snapshot.fefoCount > 0) && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-[#FF85A2]/15 border border-[#FF85A2]/30 text-xs text-[#FFB6C1] font-semibold">
                <AlertTriangle className="w-3.5 h-3.5" />
                {snapshot.lowStockCount} Menipis • {snapshot.fefoCount} FEFO
              </span>
            )}
          </div>
        </div>

        {/* Sistem Tab Navigasi Utama */}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMainTab("TEST_SETTINGS")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold transition-all duration-200 ease-silky ${
              mainTab === "TEST_SETTINGS"
                ? "bg-[#FF85A2] text-[#141414] shadow-soft-pink"
                : "bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white border border-white/[0.08]"
            }`}
          >
            <Settings2 className="w-4 h-4" />
            Test & Pengaturan AI
          </button>

          <button
            type="button"
            onClick={() => setMainTab("LIVE_MONITOR")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold transition-all duration-200 ease-silky ${
              mainTab === "LIVE_MONITOR"
                ? "bg-[#FF85A2] text-[#141414] shadow-soft-pink"
                : "bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white border border-white/[0.08]"
            }`}
          >
            <Radio className="w-4 h-4" />
            Live Monitor Chat WA
            {customerThreads.length > 0 && (
              <span
                className={`ml-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  mainTab === "LIVE_MONITOR"
                    ? "bg-[#18181B] text-[#FFB6C1]"
                    : "bg-[#FF85A2]/20 text-[#FFB6C1]"
                }`}
              >
                {customerThreads.length}
              </span>
            )}
          </button>

          {isOfficialOwner && (
            <button
              type="button"
              onClick={() => setMainTab("WA_CONNECTION")}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold transition-all duration-200 ease-silky ${
                mainTab === "WA_CONNECTION"
                  ? "bg-[#FF85A2] text-[#141414] shadow-soft-pink"
                  : "bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white border border-white/[0.08]"
              }`}
            >
              <QrCode className="w-4 h-4" />
              Koneksi WhatsApp Bot
            </button>
          )}
        </div>
      </div>

      {/* ================================================================== */}
      {/* TAB 3: KONEKSI WHATSAPP BOT (KHUSUS 2 OWNER RESMI)                 */}
      {/* ================================================================== */}
      {mainTab === "WA_CONNECTION" && isOfficialOwner && <WaBotConnectionPanel />}

      {/* ================================================================== */}
      {/* TAB 1: TEST & PENGATURAN AI                                        */}
      {/* ================================================================== */}
      {mainTab === "TEST_SETTINGS" && (
        <div className="space-y-4">
          {/* Sub-Navigasi Konsultan vs Pengaturan & Simulator WA */}
          <div className="inline-flex p-1 rounded-2xl bg-white border border-[#FAD1DE] shadow-xs gap-1">
            <button
              type="button"
              onClick={() => setAiSubTab("CONSULTANT")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
                aiSubTab === "CONSULTANT"
                  ? "bg-[#18181B] text-[#FFB6C1]"
                  : "text-zinc-600 hover:bg-[#FFF5F8]"
              }`}
            >
              <Bot className="w-4 h-4" />
              Konsultan Bisnis PeekaBoox
            </button>
            <button
              type="button"
              onClick={() => setAiSubTab("WA_ADMIN")}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
                aiSubTab === "WA_ADMIN"
                  ? "bg-[#18181B] text-[#FFB6C1]"
                  : "text-zinc-600 hover:bg-[#FFF5F8]"
              }`}
            >
              <MessageCircle className="w-4 h-4" />
              Admin WA & Simulator
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  waEnabled ? "bg-emerald-500/20 text-emerald-700" : "bg-zinc-200 text-zinc-600"
                }`}
              >
                {waEnabled ? "ON" : "OFF"}
              </span>
            </button>
          </div>

          {/* SUB-TAB 1A: KONSULTAN BISNIS */}
          {aiSubTab === "CONSULTANT" && (
            <div className="bg-white rounded-2xl border border-[#FAD1DE] shadow-sm overflow-hidden flex flex-col min-h-[520px]">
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
                  onClick={() => setConsultantMessages((prev) => prev.slice(0, 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-600 hover:text-[#18181B] hover:bg-white transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset Sesi
                </button>
              </div>

              <div className="flex-1 p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[500px] bg-[#FFF5F8]/50">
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
                      PeekaMin sedang menganalisis data toko PeekaBoox...
                    </div>
                  </div>
                )}
                <div ref={consultantEndRef} />
              </div>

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
                  placeholder="Tanya PeekaMin soal HPP PeekaBoox, ide bundling stok berlebih, atau strategi promo..."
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

          {/* SUB-TAB 1B: PENGATURAN & SIMULATOR ADMIN WA */}
          {aiSubTab === "WA_ADMIN" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-white rounded-2xl border border-[#FAD1DE] p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-bold text-base text-[#18181B]">Status Auto-Reply WA</h2>
                      <p className="text-xs text-zinc-500">
                        Nonaktifkan sementara bila admin ingin mengambil alih chat manual penuh.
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
                        {copiedWebhook ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedWebhook ? "Disalin" : "Salin"}
                      </button>
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1.5">
                      Method <code className="font-mono">POST</code> JSON{" "}
                      <code className="font-mono">{`{"sender":"628...","message":"..."}`}</code> —
                      menyimpan pesan masuk & balasan ke <code className="font-mono">wa_chat_logs</code>.
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#FAD1DE] space-y-2.5">
                    <label className="block text-xs font-bold text-[#18181B]">
                      Info Tambahan Toko (Lokasi Kirim, Jam Operasional, Promo)
                    </label>
                    <textarea
                      rows={3}
                      value={storeInfo}
                      onChange={(e) => setStoreInfo(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
                    />
                  </div>

                  <div className="pt-3 border-t border-[#FAD1DE] space-y-2.5">
                    <p className="text-xs font-bold text-[#18181B]">
                      Koneksi Kirim Balasan Manual (WA Gateway API)
                    </p>
                    <input
                      type="url"
                      value={waGatewayUrl}
                      onChange={(e) => setWaGatewayUrl(e.target.value)}
                      placeholder="https://api.fonnte.com/send (default Fonnte)"
                      className="w-full px-3 py-2 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs text-[#18181B]"
                    />
                    <input
                      type="password"
                      value={waGatewayToken}
                      onChange={(e) => setWaGatewayToken(e.target.value)}
                      placeholder={
                        hasGatewayToken
                          ? "Token tersimpan (isi hanya jika ingin mengganti)"
                          : "Token gateway opsional (kirim manual kini memakai Bot Baileys Railway)"
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs text-[#18181B]"
                    />
                    <div className="flex items-center justify-between gap-2 pt-1">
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
      )}

      {/* ================================================================== */}
      {/* TAB 2: LIVE MONITOR CHAT WA (2 KOLOM WHATSAPP WEB + REALTIME)      */}
      {/* ================================================================== */}
      {mainTab === "LIVE_MONITOR" && (
        <div className="bg-white rounded-2xl border border-[#FAD1DE] shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[600px]">
          {/* KOLOM KIRI: Daftar Customer */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#FAD1DE] flex flex-col bg-[#FFF5F8]/50">
            <div className="p-4 bg-[#FFEBF0]/70 border-b border-[#FAD1DE] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-extrabold text-sm text-[#18181B]">Daftar Chat Customer</h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#18181B] text-[#FFB6C1]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {realtimeMode === "realtime" ? "Supabase Live" : "Auto-Sync 4s"}
                </span>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={monitorSearch}
                  onChange={(e) => setMonitorSearch(e.target.value)}
                  placeholder="Cari nomor WA atau pesan..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-[#FAD1DE] text-xs text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto max-h-[300px] lg:max-h-[520px] divide-y divide-[#FAD1DE]/60">
              {customerThreads.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  Belum ada percakapan WhatsApp customer asli yang masuk ke{" "}
                  <code className="font-mono">wa_chat_logs</code>.
                </div>
              ) : (
                customerThreads.map((thread) => {
                  const isSelected = selectedPhone === thread.phone;
                  return (
                    <button
                      key={thread.phone}
                      type="button"
                      onClick={() => {
                        setSelectedPhone(thread.phone);
                        setManualNotice(null);
                      }}
                      className={`w-full text-left p-3.5 transition flex items-start gap-3 ${
                        isSelected
                          ? "bg-[#FFEBF0] border-l-4 border-l-[#18181B]"
                          : "hover:bg-white"
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold text-xs ${
                          isSelected
                            ? "bg-[#18181B] text-[#FFB6C1]"
                            : "bg-[#FAD1DE] text-[#18181B]"
                        }`}
                      >
                        <UserRound className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-extrabold text-[#18181B] truncate">
                            {thread.displayName}
                          </p>
                          <span className="text-[10px] font-medium text-zinc-500 shrink-0">
                            {formatMonitorTime(thread.lastAt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1">
                          <p className="text-xs text-zinc-600 truncate">{thread.lastMessage}</p>
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FF85A2] text-[#111111] shrink-0">
                            {thread.count}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* KOLOM KANAN: Room Chat + Ambil Alih / Balas Manual */}
          <div className="lg:col-span-8 flex flex-col bg-[#FFF5F8]/40">
            {!selectedPhone ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE] flex items-center justify-center mb-3">
                  <MessageCircle className="w-6 h-6 text-[#FF85A2]" />
                </div>
                <p className="font-bold text-sm text-[#18181B]">
                  Pilih Percakapan Customer di Sebelah Kiri
                </p>
                <p className="text-xs text-zinc-500 mt-1 max-w-sm">
                  Semua chat masuk dari webhook WhatsApp dan balasan PeekaMin AI akan tampil di sini
                  secara real-time tanpa reload.
                </p>
              </div>
            ) : (
              <>
                {/* Header Room Chat */}
                <div className="px-4 py-3 bg-[#18181B] text-white flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#FF85A2] text-[#111111] flex items-center justify-center font-extrabold text-xs shrink-0">
                      WA
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">
                        {customerNames[selectedPhone.slice(-8)]
                          ? `${customerNames[selectedPhone.slice(-8)]} (${selectedPhone})`
                          : selectedPhone}
                      </p>
                      <p className="text-[11px] text-[#FFB6C1]">
                        {activeThreadMessages.length} pesan tercatat •{" "}
                        {pausedByPhone[selectedPhone] &&
                        new Date(pausedByPhone[selectedPhone]).getTime() > Date.now()
                          ? `Bot dijeda s/d ${new Date(
                              pausedByPhone[selectedPhone]
                            ).toLocaleTimeString("id-ID", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}`
                          : "Bot PeekaMin Aktif"}
                      </p>
                    </div>
                  </div>

                  {pausedByPhone[selectedPhone] &&
                  new Date(pausedByPhone[selectedPhone]).getTime() > Date.now() ? (
                    <button
                      type="button"
                      disabled={togglingPause}
                      onClick={() => handleToggleBotPause(selectedPhone, "resume")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-400 text-[#111111] text-xs font-extrabold hover:bg-emerald-300 transition disabled:opacity-50"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      Lanjutkan Bot PeekaMin
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={togglingPause}
                      onClick={() => handleToggleBotPause(selectedPhone, "pause_1h")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-[#FFB6C1] border border-zinc-700 text-xs font-bold transition disabled:opacity-50"
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                      Pause Bot (1 Jam)
                    </button>
                  )}
                </div>

                {/* Area Bubble Chat */}
                <div className="flex-1 p-4 sm:p-5 space-y-3 overflow-y-auto max-h-[450px]">
                  {activeThreadMessages.map((msg) => {
                    const isCustomer = msg.role === "user";
                    const isAdmin = msg.role === "admin";
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isCustomer ? "justify-start" : "justify-end"}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                            isCustomer
                              ? "bg-white text-[#18181B] border border-zinc-200 rounded-bl-sm"
                              : isAdmin
                                ? "bg-[#18181B] text-[#FFF5F8] border border-[#18181B] rounded-br-sm"
                                : "bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE] rounded-br-sm"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 mb-0.5">
                            <span
                              className={`text-[10px] font-extrabold ${
                                isCustomer
                                  ? "text-zinc-500"
                                  : isAdmin
                                    ? "text-[#FF85A2]"
                                    : "text-[#D81B60]"
                              }`}
                            >
                              {isCustomer ? "Customer" : isAdmin ? "Admin" : "PeekaMin AI"}
                            </span>
                            <span
                              className={`text-[10px] ${
                                isAdmin ? "text-zinc-400" : "text-zinc-400"
                              }`}
                            >
                              {formatMonitorTime(msg.created_at)}
                            </span>
                          </div>
                          <p className="whitespace-pre-wrap">{msg.message}</p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={monitorEndRef} />
                </div>

                {manualNotice && (
                  <div className="px-4 py-1.5 bg-amber-50 border-t border-amber-200 text-[11px] text-amber-800">
                    {manualNotice}
                  </div>
                )}

                {/* Input Ambil Alih / Balas Manual */}
                <form
                  onSubmit={handleSendManualReply}
                  className="p-3 sm:p-4 bg-white border-t border-[#FAD1DE] space-y-1.5"
                >
                  <p className="text-[11px] font-bold text-zinc-500">
                    Ambil Alih / Balas Manual ke {selectedPhone}
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={manualInput}
                      onChange={(e) => setManualInput(e.target.value)}
                      placeholder="Ketik balasan manual admin ke customer..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-sm text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
                    />
                    <button
                      type="submit"
                      disabled={manualSending || !manualInput.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-[#FFB6C1] text-sm font-bold transition disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      {manualSending ? "Mengirim..." : "Kirim Manual"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
