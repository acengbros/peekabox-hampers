import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getSupabaseAdminClient,
  PAYMENT_PROOFS_BUCKET,
  requireOfficialOwner,
} from "@/lib/archive";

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

  const [dbSizeRows, proofOrders] = await Promise.all([
    prisma.$queryRaw<{ bytes: bigint }[]>`SELECT pg_database_size(current_database())::bigint AS bytes`,
    prisma.order.findMany({
      where: { payment_proof_url: { not: null } },
      select: { payment_proof_url: true },
    }),
  ]);

  const dbBytes = Number(dbSizeRows[0]?.bytes ?? BigInt(0));

  let bucketConfigured = false;
  let bucketBytes = 0;
  let bucketCount = 0;

  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const queue = [""];
      let okListed = false;
      while (queue.length > 0) {
        const prefix = queue.shift() || "";
        const { data, error } = await supabase.storage
          .from(PAYMENT_PROOFS_BUCKET)
          .list(prefix, { limit: 1000 });
        if (error) break;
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
    } catch {
      bucketConfigured = false;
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
  });
}
