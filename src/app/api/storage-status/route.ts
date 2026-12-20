import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getSupabaseAdminClient,
  PAYMENT_PROOFS_BUCKET,
  requireOfficialOwner,
} from "@/lib/archive";

function sanitizeErrorMessage(raw: unknown): string {
  const msg = raw instanceof Error ? raw.message : String(raw || "Unknown error");
  return msg.replace(/sb_secret_[A-Za-z0-9_-]+/g, "[REDACTED]");
}

export async function GET() {
  const guard = await requireOfficialOwner();
  if (!guard.ok) return guard.response;

  const dbLimitMb = Math.max(50, Number(process.env.STORAGE_DB_LIMIT_MB || 500) || 500);
  const screenshotLimitMb = Math.max(
    100,
    Number(process.env.STORAGE_SCREENSHOT_LIMIT_MB || 1024) || 1024
  );
  const dbLimitBytes = dbLimitMb * 1024 * 1024;
  const screenshotLimitBytes = screenshotLimitMb * 1024 * 1024;

  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim());
  const hasServiceRoleKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const hasAnonKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());

  const [dbSizeRows, proofOrders] = await Promise.all([
    prisma.$queryRaw<{ bytes: bigint }[]>`SELECT pg_database_size(current_database())::bigint AS bytes`,
    prisma.order.findMany({
      where: { payment_proof_url: { not: null } },
      select: { payment_proof_url: true },
    }),
  ]);

  const dbBytes = Number(dbSizeRows[0]?.bytes ?? BigInt(0));

  let bucketConfigured = false;
  let bucketExists = false;
  let bucketBytes = 0;
  let bucketCount = 0;
  let storageError: string | null = null;

  if (!hasSupabaseUrl || (!hasServiceRoleKey && !hasAnonKey)) {
    const missing: string[] = [];
    if (!hasSupabaseUrl) missing.push("NEXT_PUBLIC_SUPABASE_URL");
    if (!hasServiceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
    storageError = `Env runtime belum terbaca: ${missing.join(", ")}`;
  } else {
    const supabase = getSupabaseAdminClient();
    if (supabase) {
      try {
        if (hasServiceRoleKey) {
          const { data: buckets, error: bucketsErr } = await supabase.storage.listBuckets();
          if (bucketsErr) {
            storageError = `Supabase listBuckets gagal: ${sanitizeErrorMessage(bucketsErr.message)}`;
          } else {
            bucketExists = (buckets || []).some(
              (b) => b.name === PAYMENT_PROOFS_BUCKET || b.id === PAYMENT_PROOFS_BUCKET
            );
            if (!bucketExists) {
              storageError = `Bucket "${PAYMENT_PROOFS_BUCKET}" belum dibuat di Supabase Storage.`;
            }
          }
        } else {
          // Tanpa service role key, listBuckets tidak tersedia; lanjut coba list langsung
          bucketExists = true;
        }

        if (!storageError && bucketExists) {
          const queue = [""];
          let okListed = false;
          while (queue.length > 0) {
            const prefix = queue.shift() || "";
            const { data, error } = await supabase.storage
              .from(PAYMENT_PROOFS_BUCKET)
              .list(prefix, { limit: 1000 });
            if (error) {
              storageError = `Supabase Storage list gagal: ${sanitizeErrorMessage(error.message)}`;
              okListed = false;
              break;
            }
            okListed = true;
            for (const item of data || []) {
              if (item.id === null) {
                queue.push(prefix ? `${prefix}/${item.name}` : item.name);
              } else {
                bucketCount += 1;
                const sizeVal = Number(
                  (item.metadata as { size?: number } | null)?.size ?? 0
                );
                bucketBytes += Number.isFinite(sizeVal) ? sizeVal : 0;
              }
            }
          }
          bucketConfigured = okListed;
        }
      } catch (err) {
        bucketConfigured = false;
        storageError = `Koneksi Supabase Storage error: ${sanitizeErrorMessage(err)}`;
      }
    }
  }

  let base64Count = 0;
  let base64Bytes = 0;
  for (const row of proofOrders) {
    const u = row.payment_proof_url || "";
    if (u.startsWith("data:image/")) {
      base64Count += 1;
      const commaIdx = u.indexOf(",");
      if (commaIdx !== -1) {
        base64Bytes += Math.floor(((u.length - commaIdx - 1) * 3) / 4);
      }
    }
  }

  const screenshotBytes = bucketConfigured ? bucketBytes + base64Bytes : base64Bytes;
  const screenshotCount = bucketConfigured ? bucketCount + base64Count : base64Count;

  return NextResponse.json({
    dbBytes,
    dbLimitBytes,
    dbLimitMb,
    dbPercent: Number(Math.min(100, (dbBytes / dbLimitBytes) * 100).toFixed(2)),
    screenshotBytes,
    screenshotCount,
    screenshotLimitBytes,
    screenshotLimitMb,
    screenshotPercent: Number(
      Math.min(100, (screenshotBytes / screenshotLimitBytes) * 100).toFixed(2)
    ),
    bucketConfigured,
    bucketExists,
    storageError,
    envStatus: {
      hasSupabaseUrl,
      hasServiceRoleKey,
      hasAnonKey,
    },
  });
}
