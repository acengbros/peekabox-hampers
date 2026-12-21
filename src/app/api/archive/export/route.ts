import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { prisma } from "@/lib/prisma";
import {
  extractStorageObjectPath,
  formatWibDateTime,
  getSupabaseAdminClient,
  PAYMENT_PROOFS_BUCKET,
  requireOfficialOwner,
  resolveArchivePeriod,
  type ArchivePeriodInput,
} from "@/lib/archive";
import { logActivity } from "@/lib/activity-log";

function mapChannelLabel(channel: string, orderSource: string): string {
  if (channel === "SHOPEE" || orderSource === "SHOPEE") return "Shopee";
  if (channel === "WHATSAPP_WEB") return "WA / Web";
  return "Manual";
}

function extFromMime(mime: string, url: string): string {
  const m = mime.toLowerCase();
  if (m.includes("png") || /\.png(\?|$)/i.test(url)) return "png";
  if (m.includes("webp") || /\.webp(\?|$)/i.test(url)) return "webp";
  return "jpg";
}

async function fetchProofBuffer(
  proofUrl: string,
  supabase: ReturnType<typeof getSupabaseAdminClient>
): Promise<{ buffer: Buffer; ext: string } | null> {
  if (proofUrl.startsWith("data:image/")) {
    const match = proofUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) return null;
    return {
      buffer: Buffer.from(match[2], "base64"),
      ext: extFromMime(match[1], ""),
    };
  }

  const objPath = extractStorageObjectPath(proofUrl, PAYMENT_PROOFS_BUCKET);
  if (objPath && supabase) {
    try {
      const { data, error } = await supabase.storage
        .from(PAYMENT_PROOFS_BUCKET)
        .download(objPath);
      if (!error && data) {
        const ab = await data.arrayBuffer();
        return {
          buffer: Buffer.from(ab),
          ext: extFromMime(data.type || "", objPath),
        };
      }
    } catch {
      // Lanjut fallback HTTP fetch jika perlu
    }
  }

  if (proofUrl.startsWith("https://") || proofUrl.startsWith("http://")) {
    try {
      const res = await fetch(proofUrl);
      if (!res.ok) return null;
      const ab = await res.arrayBuffer();
      return {
        buffer: Buffer.from(ab),
        ext: extFromMime(res.headers.get("content-type") || "", proofUrl),
      };
    } catch {
      return null;
    }
  }

  return null;
}

export async function POST(req: NextRequest) {
  const guard = await requireOfficialOwner();
  if (!guard.ok) return guard.response;
  const user = guard.user;

  try {
    const body = (await req.json()) as ArchivePeriodInput & { includeActivityLogs?: boolean };
    const includeActivityLogs = Boolean(body.includeActivityLogs);
    const period = resolveArchivePeriod(body);

    const dateWhere =
      period.start && period.end ? { gte: period.start, lte: period.end } : undefined;

    const [orders, reviewers, activityLogs] = await Promise.all([
      prisma.order.findMany({
        where: dateWhere ? { created_at: dateWhere } : undefined,
        orderBy: { created_at: "asc" },
      }),
      prisma.user.findMany({
        select: { id: true, full_name: true, username: true },
      }),
      includeActivityLogs
        ? prisma.activityLog.findMany({
            where: dateWhere ? { created_at: dateWhere } : undefined,
            orderBy: { created_at: "asc" },
          })
        : Promise.resolve([]),
    ]);

    const userMap = new Map(
      reviewers.map((u) => [u.id, `${u.full_name} (@${u.username})`])
    );
    const supabase = getSupabaseAdminClient();
    const zip = new JSZip();
    const screenshotsFolder = zip.folder("screenshots");

    const wb = new ExcelJS.Workbook();
    wb.creator = "PeekaBoox ERP";
    wb.created = new Date();

    // =========================================================================
    // SHEET 1: Data Pesanan
    // =========================================================================
    const sheetOrders = wb.addWorksheet("Data Pesanan");
    sheetOrders.columns = [
      { header: "No/ID Pesanan", key: "order_number", width: 22 },
      { header: "Tanggal & Jam", key: "created_at", width: 20 },
      { header: "Channel", key: "channel", width: 14 },
      { header: "Nama Pembeli", key: "buyer", width: 26 },
      { header: "No. WA/Kontak", key: "phone", width: 18 },
      { header: "Alamat Pengiriman", key: "address", width: 32 },
      { header: "Paket/Edisi Hampers", key: "edition", width: 24 },
      { header: "Jumlah (Qty)", key: "qty", width: 13 },
      { header: "Catatan/Wish Card", key: "notes", width: 34 },
      { header: "Harga Jual Total (Rp)", key: "total_price", width: 20 },
      { header: "Potongan Channel (Rp)", key: "platform_fee", width: 20 },
      { header: "HPP Total (Rp)", key: "hpp_snapshot", width: 18 },
      { header: "Laba Bersih (Rp)", key: "net_profit", width: 18 },
      { header: "Status Pembayaran", key: "payment_status", width: 22 },
      { header: "Screenshot", key: "screenshot", width: 18 },
      { header: "Di-approve/Ditolak Oleh", key: "reviewed_by", width: 24 },
      { header: "Tanggal Verifikasi", key: "reviewed_at", width: 20 },
      { header: "Alasan Tolak", key: "reject_reason", width: 26 },
      { header: "Status Pesanan/Packing", key: "status", width: 20 },
      { header: "Diproses Oleh (Packer)", key: "packed_by", width: 22 },
    ];

    const headerRow = sheetOrders.getRow(1);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF18181B" },
    };
    sheetOrders.views = [{ state: "frozen", ySplit: 1 }];

    for (let idx = 0; idx < orders.length; idx++) {
      const o = orders[idx];
      const rowNum = idx + 2;
      const notesJoined = [
        o.wish_card_text ? `Wish: ${o.wish_card_text}` : null,
        o.special_note ? `Khusus: ${o.special_note}` : null,
        o.buyer_notes ? `Catatan: ${o.buyer_notes}` : null,
      ]
        .filter(Boolean)
        .join(" | ");

      let proofFilename: string | null = null;
      if (o.payment_proof_url && screenshotsFolder) {
        const fetched = await fetchProofBuffer(o.payment_proof_url, supabase);
        if (fetched) {
          const safeId = o.order_number.replace(/[^a-zA-Z0-9_-]/g, "_");
          proofFilename = `${safeId}.${fetched.ext}`;
          screenshotsFolder.file(proofFilename, fetched.buffer);
        }
      }

      const isExcludedFinance =
        o.payment_status === "REJECTED" ||
        o.status === "CANCELLED" ||
        o.status === "RETURNED";

      const row = sheetOrders.addRow({
        order_number: o.order_number,
        created_at: formatWibDateTime(o.created_at),
        channel: mapChannelLabel(o.channel, o.order_source),
        buyer:
          o.sender_name && o.recipient_name && o.sender_name !== o.recipient_name
            ? `${o.sender_name} -> ${o.recipient_name}`
            : o.sender_name || o.recipient_name,
        phone: o.recipient_phone || "-",
        address: o.shipping_address || "-",
        edition: o.edition_name_snapshot,
        qty: o.quantity,
        notes: notesJoined || "-",
        total_price: o.total_price,
        platform_fee: o.platform_fee,
        hpp_snapshot: o.hpp_snapshot,
        net_profit: {
          formula: `IF(OR(N${rowNum}="REJECTED",S${rowNum}="CANCELLED",S${rowNum}="RETURNED"),0,J${rowNum}-K${rowNum}-L${rowNum})`,
          result: isExcludedFinance
            ? 0
            : Math.round(o.total_price - o.platform_fee - o.hpp_snapshot),
        },
        payment_status: o.payment_status,
        screenshot: proofFilename ? "Lihat Bukti" : "-",
        reviewed_by: o.payment_reviewed_by
          ? userMap.get(o.payment_reviewed_by) || o.payment_reviewed_by
          : "-",
        reviewed_at: o.payment_reviewed_at ? formatWibDateTime(o.payment_reviewed_at) : "-",
        reject_reason: o.payment_reject_reason || "-",
        status: o.status,
        packed_by: o.packed_by_name || "-",
      });

      if (proofFilename) {
        const cell = row.getCell("screenshot");
        cell.value = {
          text: "Lihat Bukti",
          hyperlink: `screenshots/${proofFilename}`,
        };
        cell.font = { color: { argb: "FFD81B60" }, underline: true, bold: true };
      }

      for (const colKey of ["total_price", "platform_fee", "hpp_snapshot", "net_profit"]) {
        row.getCell(colKey).numFmt = "#,##0";
      }
    }

    // =========================================================================
    // SHEET 2: Ringkasan (Rumus COUNTIF / SUM / SUMIF)
    // =========================================================================
    const sheetSummary = wb.addWorksheet("Ringkasan");
    sheetSummary.columns = [
      { header: "Metrik Ringkasan", key: "metric", width: 38 },
      { header: "Nilai", key: "value", width: 24 },
    ];
    const sumHeader = sheetSummary.getRow(1);
    sumHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
    sumHeader.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF18181B" },
    };

    const hasOrders = orders.length > 0;
    const lastOrderRow = orders.length + 1;

    sheetSummary.addRow({ metric: "Periode Arsip", value: period.label });
    sheetSummary.addRow({
      metric: "Total Pesanan Masuk",
      value: hasOrders
        ? { formula: `COUNTA('Data Pesanan'!A2:A${lastOrderRow})`, result: orders.length }
        : 0,
    });
    sheetSummary.addRow({
      metric: "Total Pembayaran APPROVED",
      value: hasOrders
        ? {
            formula: `COUNTIF('Data Pesanan'!N2:N${lastOrderRow},"APPROVED")`,
            result: orders.filter((o) => o.payment_status === "APPROVED").length,
          }
        : 0,
    });
    sheetSummary.addRow({
      metric: "Total Pembayaran PENDING_VERIFICATION",
      value: hasOrders
        ? {
            formula: `COUNTIF('Data Pesanan'!N2:N${lastOrderRow},"PENDING_VERIFICATION")`,
            result: orders.filter((o) => o.payment_status === "PENDING_VERIFICATION").length,
          }
        : 0,
    });
    sheetSummary.addRow({
      metric: "Total Pembayaran REJECTED",
      value: hasOrders
        ? {
            formula: `COUNTIF('Data Pesanan'!N2:N${lastOrderRow},"REJECTED")`,
            result: orders.filter((o) => o.payment_status === "REJECTED").length,
          }
        : 0,
    });

    const validFinanceOrders = orders.filter(
      (o) =>
        o.payment_status !== "REJECTED" &&
        o.status !== "CANCELLED" &&
        o.status !== "RETURNED"
    );

    const grossRow = sheetSummary.addRow({
      metric: "Omzet Kotor (Non-Batal/Ditolak)",
      value: hasOrders
        ? {
            formula: `SUMIFS('Data Pesanan'!J2:J${lastOrderRow},'Data Pesanan'!N2:N${lastOrderRow},"<>REJECTED",'Data Pesanan'!S2:S${lastOrderRow},"<>CANCELLED",'Data Pesanan'!S2:S${lastOrderRow},"<>RETURNED")`,
            result: Math.round(validFinanceOrders.reduce((s, o) => s + o.total_price, 0)),
          }
        : 0,
    });
    const approvedGrossRow = sheetSummary.addRow({
      metric: "Omzet Pembayaran APPROVED (Aktif)",
      value: hasOrders
        ? {
            formula: `SUMIFS('Data Pesanan'!J2:J${lastOrderRow},'Data Pesanan'!N2:N${lastOrderRow},"APPROVED",'Data Pesanan'!S2:S${lastOrderRow},"<>CANCELLED",'Data Pesanan'!S2:S${lastOrderRow},"<>RETURNED")`,
            result: Math.round(
              validFinanceOrders
                .filter((o) => o.payment_status === "APPROVED")
                .reduce((s, o) => s + o.total_price, 0)
            ),
          }
        : 0,
    });
    const feeRow = sheetSummary.addRow({
      metric: "Total Potongan Channel",
      value: hasOrders
        ? {
            formula: `SUMIFS('Data Pesanan'!K2:K${lastOrderRow},'Data Pesanan'!N2:N${lastOrderRow},"<>REJECTED",'Data Pesanan'!S2:S${lastOrderRow},"<>CANCELLED",'Data Pesanan'!S2:S${lastOrderRow},"<>RETURNED")`,
            result: Math.round(validFinanceOrders.reduce((s, o) => s + o.platform_fee, 0)),
          }
        : 0,
    });
    const hppRow = sheetSummary.addRow({
      metric: "Total HPP",
      value: hasOrders
        ? {
            formula: `SUMIFS('Data Pesanan'!L2:L${lastOrderRow},'Data Pesanan'!N2:N${lastOrderRow},"<>REJECTED",'Data Pesanan'!S2:S${lastOrderRow},"<>CANCELLED",'Data Pesanan'!S2:S${lastOrderRow},"<>RETURNED")`,
            result: Math.round(validFinanceOrders.reduce((s, o) => s + o.hpp_snapshot, 0)),
          }
        : 0,
    });
    const netRow = sheetSummary.addRow({
      metric: "Total Laba Bersih",
      value: hasOrders
        ? {
            formula: `SUM('Data Pesanan'!M2:M${lastOrderRow})`,
            result: Math.round(
              validFinanceOrders.reduce(
                (s, o) => s + (o.total_price - o.platform_fee - o.hpp_snapshot),
                0
              )
            ),
          }
        : 0,
    });

    for (const r of [grossRow, approvedGrossRow, feeRow, hppRow, netRow]) {
      r.getCell("value").numFmt = "#,##0";
    }
    netRow.font = { bold: true };

    // =========================================================================
    // SHEET 3: Log Aktivitas (opsional jika includeActivityLogs = true)
    // =========================================================================
    if (includeActivityLogs) {
      const sheetLogs = wb.addWorksheet("Log Aktivitas");
      sheetLogs.columns = [
        { header: "Waktu (WIB)", key: "created_at", width: 22 },
        { header: "Nama Pelaku", key: "actor_name", width: 24 },
        { header: "Role", key: "actor_role", width: 12 },
        { header: "Jenis Aksi", key: "action", width: 24 },
        { header: "Keterangan", key: "description", width: 64 },
      ];
      const logHeader = sheetLogs.getRow(1);
      logHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
      logHeader.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF18181B" },
      };
      sheetLogs.views = [{ state: "frozen", ySplit: 1 }];

      for (const l of activityLogs) {
        sheetLogs.addRow({
          created_at: formatWibDateTime(l.created_at),
          actor_name: l.actor_name,
          actor_role: l.actor_role,
          action: l.action,
          description: l.description,
        });
      }
    }

    const xlsxArrayBuffer = await wb.xlsx.writeBuffer();
    zip.file(period.xlsxFilename, Buffer.from(xlsxArrayBuffer));

    const zipBuffer = await zip.generateAsync({
      type: "nodebuffer",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    });

    await logActivity({
      actorId: user.id,
      actorName: user.full_name,
      actorRole: user.role,
      action: "EXPORT_ARCHIVE",
      entityType: "ARCHIVE",
      entityId: period.fileSlug,
      description: `Mengunduh arsip ${period.zipFilename} (${orders.length} pesanan${
        includeActivityLogs ? `, ${activityLogs.length} log aktivitas` : ""
      }).`,
    });

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${period.zipFilename}"`,
        "X-Archive-Filename": period.zipFilename,
        "X-Exported-Orders": String(orders.length),
        "X-Exported-Logs": String(activityLogs.length),
      },
    });
  } catch (err: unknown) {
    console.error("Archive export error:", err);
    const msg = err instanceof Error ? err.message : "Gagal membuat file arsip ZIP.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
