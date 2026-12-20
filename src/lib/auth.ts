import crypto from "crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import type { UserRole } from "@prisma/client";

export const SESSION_COOKIE_NAME = "pinkbox_session";
const SESSION_SECRET =
  process.env.SESSION_SECRET || "pinkbox-erp-local-secret-key-2026";

export interface SessionUser {
  id: string;
  username: string;
  full_name: string;
  role: UserRole;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

interface TokenPayload {
  userId: string;
  exp: number;
}

export function createSessionToken(userId: string): string {
  const payload: TokenPayload = {
    userId,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 hari
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function parseSessionToken(token: string): TokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as TokenPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getOfficialOwnerIds(): Promise<string[]> {
  const owners = await prisma.user.findMany({
    where: { role: "OWNER", is_active: true, is_flagged: false },
    orderBy: { created_at: "asc" },
    take: 2,
    select: { id: true },
  });
  return owners.map((o) => o.id);
}

export type AccessDeniedReason = "UNAUTHENTICATED" | "INACTIVE" | "FLAGGED" | "EXPIRED";

export type UserAccessEvaluation =
  | { ok: true; user: SessionUser }
  | { ok: false; reason: AccessDeniedReason; message: string; flag_reason?: string | null };

export async function evaluateUserAccess(userId: string): Promise<UserAccessEvaluation> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      full_name: true,
      role: true,
      is_active: true,
      expires_at: true,
      created_by: true,
      is_flagged: true,
      flag_reason: true,
    },
  });

  if (!user) {
    return {
      ok: false,
      reason: "UNAUTHENTICATED",
      message: "Sesi tidak valid. Silakan masuk kembali.",
    };
  }

  if (user.is_flagged) {
    return {
      ok: false,
      reason: "FLAGGED",
      message: user.flag_reason
        ? `Akun ditandai / tidak diizinkan (${user.flag_reason}). Hubungi Owner.`
        : "Akun ditandai / tidak diizinkan. Hubungi Owner.",
      flag_reason: user.flag_reason,
    };
  }

  if (user.role === "OWNER") {
    const officialOwnerIds = await getOfficialOwnerIds();
    if (officialOwnerIds.length >= 2 && !officialOwnerIds.includes(user.id)) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          is_flagged: true,
          flag_reason: "Akun dibuat di luar otorisasi 2 Owner",
        },
      });
      return {
        ok: false,
        reason: "FLAGGED",
        message: "Akun ditandai / tidak diizinkan (melebihi batas 2 Owner resmi).",
        flag_reason: "Akun dibuat di luar otorisasi 2 Owner",
      };
    }

    if (!user.is_active) {
      return {
        ok: false,
        reason: "INACTIVE",
        message: "Akun Anda dinonaktifkan. Hubungi Owner utama.",
      };
    }
  } else {
    // PACKER wajib dibuat oleh salah satu dari 2 Owner resmi
    const officialOwnerIds = await getOfficialOwnerIds();
    if (!user.created_by || !officialOwnerIds.includes(user.created_by)) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          is_flagged: true,
          flag_reason: "Akun dibuat di luar otorisasi 2 Owner",
        },
      });
      return {
        ok: false,
        reason: "FLAGGED",
        message: "Akun ditandai / tidak diizinkan (Akun dibuat di luar otorisasi 2 Owner).",
        flag_reason: "Akun dibuat di luar otorisasi 2 Owner",
      };
    }

    if (!user.is_active) {
      return {
        ok: false,
        reason: "INACTIVE",
        message: "Akun Anda dinonaktifkan oleh Owner. Hubungi Owner.",
      };
    }

    if (!user.expires_at || new Date() > user.expires_at) {
      return {
        ok: false,
        reason: "EXPIRED",
        message: "Masa aktif akun packer telah berakhir. Hubungi owner untuk perpanjangan.",
      };
    }
  }

  return {
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
    },
  };
}

export const getSessionAccessState = cache(async (): Promise<UserAccessEvaluation> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return { ok: false, reason: "UNAUTHENTICATED", message: "Belum login." };
  }

  const parsed = parseSessionToken(token);
  if (!parsed) {
    return { ok: false, reason: "UNAUTHENTICATED", message: "Token sesi kedaluwarsa." };
  }

  return evaluateUserAccess(parsed.userId);
});

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const result = await getSessionAccessState();
  return result.ok ? result.user : null;
});
