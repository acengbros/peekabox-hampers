"use client";

import React, { useState } from "react";
import {
  Activity,
  Search,
  RefreshCw,
  ShieldCheck,
  PackageCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export interface ActivityLogDTO {
  id: string;
  actor_id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  description: string;
  created_at: string;
}

interface Props {
  initialLogs: ActivityLogDTO[];
  initialTotal: number;
}

const ACTION_BADGE_MAP: Record<string, string> = {
  LOGIN: "bg-emerald-50 text-emerald-700 border-emerald-200",
  LOGOUT: "bg-zinc-100 text-zinc-700 border-zinc-200",
  FLAGGED_LOGIN_ATTEMPT: "bg-red-100 text-red-800 border-red-300",
  EXPIRED_LOGIN_ATTEMPT: "bg-amber-100 text-amber-800 border-amber-300",
  BLOCKED_LOGIN_ATTEMPT: "bg-red-50 text-red-700 border-red-200",
  CREATE_PACKER: "bg-[#FFEBF0] text-[#D81B60] border-[#FAD1DE]",
  EXTEND_PACKER: "bg-pink-50 text-pink-800 border-pink-200",
  DISABLE_PACKER: "bg-amber-50 text-amber-800 border-amber-200",
  DELETE_PACKER: "bg-red-100 text-red-800 border-red-300",
  DELETE_ORDER: "bg-red-100 text-red-800 border-red-300",
  APPROVE_PAYMENT: "bg-emerald-50 text-emerald-800 border-emerald-200",
  REJECT_PAYMENT: "bg-red-100 text-red-800 border-red-300",
  CLAIM_ORDER: "bg-sky-50 text-sky-800 border-sky-200",
  UPDATE_ORDER_STATUS: "bg-[#18181B] text-[#FFB6C1] border-[#18181B]",
  PRINT_LABEL: "bg-purple-50 text-purple-800 border-purple-200",
  EXPORT_ARCHIVE: "bg-indigo-50 text-indigo-800 border-indigo-200",
  PURGE_ARCHIVE: "bg-rose-100 text-rose-800 border-rose-300",
};

function formatWibDateTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });
}

export default function ActivityLogsClient({ initialLogs, initialTotal }: Props) {
  const [logs, setLogs] = useState<ActivityLogDTO[]>(initialLogs);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(Math.max(1, Math.ceil(initialTotal / 30)));
  const [roleFilter, setRoleFilter] = useState<"ALL" | "OWNER" | "PACKER">("ALL");
  const [searchText, setSearchText] = useState("");
  const [loading, setLoading] = useState(false);

  async function fetchLogs(nextRole = roleFilter, nextQuery = searchText, nextPage = 1) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        role: nextRole,
        page: String(nextPage),
        limit: "30",
      });
      if (nextQuery.trim()) qs.set("q", nextQuery.trim());
      const res = await fetch(`/api/activity-logs?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs || []);
        setTotal(data.total ?? 0);
        setPage(data.page ?? 1);
        setTotalPages(data.totalPages ?? 1);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleRoleChange(nextRole: "ALL" | "OWNER" | "PACKER") {
    setRoleFilter(nextRole);
    fetchLogs(nextRole, searchText, 1);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    fetchLogs(roleFilter, searchText, 1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-6 h-6 text-[#FF85A2]" />
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B]">
              Log Aktivitas Sistem
            </h2>
          </div>
          <p className="text-sm text-zinc-600 mt-1">
            Audit trail permanen (append-only) seluruh aktivitas Owner &amp; Tim Packer ({total}{" "}
            catatan).
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => fetchLogs(roleFilter, searchText, page)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#18181B] text-[#FFB6C1] text-xs font-bold hover:bg-black transition disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Log
        </button>
      </div>

      {/* Filter Cepat + Search */}
      <div className="bg-white rounded-2xl border border-[#FAD1DE] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "ALL", label: "Semua" },
              { id: "OWNER", label: "Owner" },
              { id: "PACKER", label: "Packer" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleRoleChange(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                roleFilter === tab.id
                  ? "bg-[#18181B] text-[#FFB6C1]"
                  : "bg-[#FFF5F8] text-zinc-700 border border-[#FAD1DE] hover:border-[#FF85A2]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full md:w-80">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Cari nama, aksi, atau no order..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FFF5F8] border border-[#FAD1DE] text-xs focus:outline-none focus:ring-2 focus:ring-[#FF85A2]"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-[#FFEBF0] hover:bg-[#FAD1DE] text-xs font-bold text-[#18181B] border border-[#FAD1DE]"
          >
            Cari
          </button>
        </form>
      </div>

      {/* Daftar Log */}
      {logs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#FAD1DE] p-10 text-center space-y-2">
          <Activity className="w-9 h-9 text-[#FF85A2] mx-auto" />
          <p className="text-sm font-bold text-[#18181B]">Belum ada catatan aktivitas.</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#FAD1DE] overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFF5F8] border-b border-[#FAD1DE] text-zinc-600 uppercase text-[11px] font-bold">
                <tr>
                  <th className="px-4 py-3">Waktu (WIB)</th>
                  <th className="px-4 py-3">Pelaku</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Detail Aktivitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#FAD1DE]/60">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FFF5F8]/60 transition">
                    <td className="px-4 py-3 whitespace-nowrap text-zinc-500 font-medium">
                      {formatWibDateTime(log.created_at)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#18181B]">{log.actor_name}</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            log.actor_role === "OWNER"
                              ? "bg-[#18181B] text-[#FFB6C1]"
                              : "bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE]"
                          }`}
                        >
                          {log.actor_role === "OWNER" ? (
                            <ShieldCheck className="w-2.5 h-2.5" />
                          ) : (
                            <PackageCheck className="w-2.5 h-2.5" />
                          )}
                          {log.actor_role}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                          ACTION_BADGE_MAP[log.action] ||
                          "bg-zinc-50 text-zinc-700 border-zinc-200"
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-700 leading-relaxed">{log.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-[#FAD1DE]/70">
            {logs.map((log) => (
              <div key={log.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-extrabold text-xs text-[#18181B] truncate">
                      {log.actor_name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        log.actor_role === "OWNER"
                          ? "bg-[#18181B] text-[#FFB6C1]"
                          : "bg-[#FFEBF0] text-[#18181B] border border-[#FAD1DE]"
                      }`}
                    >
                      {log.actor_role}
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-400 shrink-0">
                    {formatWibDateTime(log.created_at)}
                  </span>
                </div>
                <div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                      ACTION_BADGE_MAP[log.action] ||
                      "bg-zinc-50 text-zinc-700 border-zinc-200"
                    }`}
                  >
                    {log.action}
                  </span>
                </div>
                <p className="text-xs text-zinc-700 leading-relaxed">{log.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-zinc-600">
          <span>
            Halaman <strong>{page}</strong> dari <strong>{totalPages}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => fetchLogs(roleFilter, searchText, page - 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#FAD1DE] font-bold disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => fetchLogs(roleFilter, searchText, page + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#FAD1DE] font-bold disabled:opacity-40"
            >
              Berikutnya <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
