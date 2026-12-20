import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getOfficialOwnerIds, getSessionAccessState, type SessionUser } from "./auth";

export const PAYMENT_PROOFS_BUCKET = "payment-proofs";

const MONTH_NAMES_ID = [
  "januari",
  "februari",
  "maret",
  "april",
  "mei",
  "juni",
  "juli",
  "agustus",
  "september",
  "oktober",
  "november",
  "desember",
];

export type ArchivePeriodMode = "MONTH" | "RANGE" | "ALL";

export interface ArchivePeriodInput {
  mode?: ArchivePeriodMode;
  month?: number;
  year?: number;
  startDate?: string;
  endDate?: string;
}

export interface ResolvedArchivePeriod {
  mode: ArchivePeriodMode;
  start: Date | null;
  end: Date | null;
  label: string;
  fileSlug: string;
  zipFilename: string;
  xlsxFilename: string;
}

export async function requireOfficialOwner(): Promise<
  { ok: true; user: SessionUser } | { ok: false; response: NextResponse }
> {
  const access = await getSessionAccessState();
  if (!access.ok) {
    const status = access.reason === "UNAUTHENTICATED" ? 401 : 403;
    return {
      ok: false,
      response: NextResponse.json({ error: access.message, code: access.reason }, { status }),
    };
  }

  if (access.user.role !== "OWNER") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Akses ditolak. Fitur ini khusus untuk 2 Owner resmi." },
        { status: 403 }
      ),
    };
  }

  const officialOwnerIds = await getOfficialOwnerIds();
  if (!officialOwnerIds.includes(access.user.id)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Akses ditolak. Akun Anda tidak termasuk dalam 2 Owner resmi." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user: access.user };
}

function getWibTodayParts(): { year: number; month: number } {
  const wibNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return {
    year: wibNow.getUTCFullYear(),
    month: wibNow.getUTCMonth() + 1,
  };
}

function wibDateStart(yyyyMmDd: string): Date {
  return new Date(`${yyyyMmDd}T00:00:00.000+07:00`);
}

function wibDateEnd(yyyyMmDd: string): Date {
  return new Date(`${yyyyMmDd}T23:59:59.999+07:00`);
}

export function resolveArchivePeriod(input: ArchivePeriodInput): ResolvedArchivePeriod {
  const mode: ArchivePeriodMode =
    input.mode === "MONTH" || input.mode === "RANGE" ? input.mode : "ALL";
  const today = getWibTodayParts();

  if (mode === "MONTH") {
    const year = Math.min(2100, Math.max(2020, Number(input.year) || today.year));
    const month = Math.min(12, Math.max(1, Number(input.month) || today.month));
    const monthName = MONTH_NAMES_ID[month - 1];
    const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0) - 7 * 3600_000);
    const end = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0) - 7 * 3600_000 - 1);
    const fileSlug = `${monthName}-${year}`;
    return {
      mode,
      start,
      end,
      label: `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} ${year}`,
      fileSlug,
      zipFilename: `arsip-peekaboox-${fileSlug}.zip`,
      xlsxFilename: `rekap-peekaboox-${fileSlug}.xlsx`,
    };
  }

  if (mode === "RANGE" && input.startDate && input.endDate) {
    const startStr = input.startDate.slice(0, 10);
    const endStr = input.endDate.slice(0, 10);
    const [s, e] = startStr <= endStr ? [startStr, endStr] : [endStr, startStr];
    const start = wibDateStart(s);
    const end = wibDateEnd(e);

    // Cek apakah rentang persis 1 bulan penuh
    const sParts = s.split("-").map(Number);
    const eParts = e.split("-").map(Number);
    if (sParts.length === 3 && eParts.length === 3 && sParts[0] === eParts[0] && sParts[1] === eParts[1]) {
      const lastDay = new Date(Date.UTC(sParts[0], sParts[1], 0)).getUTCDate();
      if (sParts[2] === 1 && eParts[2] === lastDay) {
        const monthName = MONTH_NAMES_ID[sParts[1] - 1];
        const fileSlug = `${monthName}-${sParts[0]}`;
        return {
          mode,
          start,
          end,
          label: `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} ${sParts[0]}`,
          fileSlug,
          zipFilename: `arsip-peekaboox-${fileSlug}.zip`,
          xlsxFilename: `rekap-peekaboox-${fileSlug}.xlsx`,
        };
      }
    }

    const fileSlug = `${s}_sd_${e}`;
    return {
      mode,
      start,
      end,
      label: `${s} s/d ${e}`,
      fileSlug,
      zipFilename: `arsip-peekaboox-${fileSlug}.zip`,
      xlsxFilename: `rekap-peekaboox-${fileSlug}.xlsx`,
    };
  }

  const monthName = MONTH_NAMES_ID[today.month - 1];
  const fileSlug = `${monthName}-${today.year}`;
  return {
    mode: "ALL",
    start: null,
    end: null,
    label: "Semua Data",
    fileSlug,
    zipFilename: `arsip-peekaboox-${fileSlug}.zip`,
    xlsxFilename: `rekap-peekaboox-${fileSlug}.xlsx`,
  };
}

export function getSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export function extractStorageObjectPath(urlOrPath: string, bucket = PAYMENT_PROOFS_BUCKET): string | null {
  if (!urlOrPath || urlOrPath.startsWith("data:")) return null;
  const publicMarker = `/storage/v1/object/public/${bucket}/`;
  const idx = urlOrPath.indexOf(publicMarker);
  if (idx !== -1) {
    return decodeURIComponent(urlOrPath.slice(idx + publicMarker.length).split("?")[0]);
  }
  const authMarker = `/storage/v1/object/${bucket}/`;
  const idx2 = urlOrPath.indexOf(authMarker);
  if (idx2 !== -1) {
    return decodeURIComponent(urlOrPath.slice(idx2 + authMarker.length).split("?")[0]);
  }
  return null;
}

export function formatWibDateTime(date: Date): string {
  return date.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });
}
