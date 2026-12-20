import { prisma } from "./prisma";
import {
  computeEditionMetrics,
  daysUntilExpiry,
  DEFAULT_OUTER_BOX_FEE,
  formatRupiah,
} from "./bom";
import {
  DEFAULT_REINVEST_PERCENT,
  DEFAULT_SHOPEE_FEE_PERCENT,
} from "./finance";
import { generateTextWithGemini, type ChatTurn } from "./gemini";
import { BRAND_NAME, BRAND_SLOGAN, resolveStoreName } from "./brand";

export const SIMULATOR_PHONE = "SIMULATOR_WA";
export const SETTING_WA_ENABLED = "peekamin_wa_enabled";
export const SETTING_WA_STORE_INFO = "peekamin_store_info";
export const SETTING_WA_GATEWAY_URL = "peekamin_wa_gateway_url";
export const SETTING_WA_GATEWAY_TOKEN = "peekamin_wa_gateway_token";

export const DEFAULT_WA_STORE_INFO =
  "Pengiriman dari Gudang PeekaBoox (Gifts that keep on giving) — Senin–Sabtu 09.00–19.00 WIB. Order masuk sebelum jam 14.00 WIB ikut pengiriman hari yang sama. Gratis wish card custom di setiap paket.";

export async function getPeekaBoxContext() {
  const [editions, materials, settingsRows, orderSums, purchaseSums, activeOrderCount] =
    await Promise.all([
      prisma.edition.findMany({
        where: { is_archived: false },
        include: { items: { include: { raw_material: true } } },
        orderBy: { created_at: "asc" },
      }),
      prisma.rawMaterial.findMany({ orderBy: { current_stock: "asc" } }),
      prisma.appSetting.findMany(),
      prisma.order.aggregate({
        where: {
          status: { notIn: ["PENDING_PAYMENT", "CANCELLED", "RETURNED"] },
        },
        _sum: {
          total_price: true,
          hpp_snapshot: true,
          reinvest_amount: true,
          owner_take_amount: true,
        },
        _count: true,
      }),
      prisma.purchaseLog.aggregate({
        _sum: { total_cost: true },
      }),
      prisma.order.count({
        where: {
          status: { in: ["NEED_ASSEMBLY", "IN_PROGRESS", "READY_TO_SHIP"] },
        },
      }),
    ]);

  const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
  const storeName = resolveStoreName(settingsMap.store_name);
  const outerBoxFee = Number(settingsMap.outer_box_fee) || DEFAULT_OUTER_BOX_FEE;
  const shopeeFeeRaw = Number(settingsMap.shopee_fee_percent);
  const reinvestRaw = Number(settingsMap.reinvest_profit_percent);
  const shopeeFeePercent =
    Number.isFinite(shopeeFeeRaw) && shopeeFeeRaw >= 0 ? shopeeFeeRaw : DEFAULT_SHOPEE_FEE_PERCENT;
  const reinvestPercent =
    Number.isFinite(reinvestRaw) && reinvestRaw >= 0 ? reinvestRaw : DEFAULT_REINVEST_PERCENT;

  const editionSummaries = editions.map((ed) => {
    const metrics = computeEditionMetrics(ed);
    return {
      id: ed.id,
      slug: ed.slug,
      name: ed.name,
      description: ed.description,
      selling_price: ed.selling_price,
      is_active: ed.is_active,
      hpp: Math.round(metrics.hpp),
      marginAmount: Math.round(metrics.marginAmount),
      marginPercent: Math.round(metrics.marginPercent),
      maxStock: metrics.maxStock,
      bottleneck: metrics.bottleneck?.name ?? null,
    };
  });

  const lowStock = materials
    .filter((m) => m.current_stock <= m.min_stock_alert)
    .map((m) => ({
      name: m.name,
      current_stock: m.current_stock,
      min_stock_alert: m.min_stock_alert,
      unit: m.unit,
      cost_price: m.cost_price,
    }));

  const fefoSoon = materials
    .map((m) => ({
      name: m.name,
      current_stock: m.current_stock,
      unit: m.unit,
      days_left: daysUntilExpiry(m.expired_date),
    }))
    .filter((m) => m.days_left !== null && m.days_left <= 30);

  const surplusMaterials = materials
    .filter((m) => m.category === "ISI_HAMPERS" && m.current_stock > m.min_stock_alert * 2)
    .slice(0, 6)
    .map((m) => ({
      name: m.name,
      current_stock: m.current_stock,
      unit: m.unit,
      cost_price: m.cost_price,
    }));

  const totalPurchaseSpend = purchaseSums._sum.total_cost || 0;
  const revolvingCapital = Math.round(
    (orderSums._sum.hpp_snapshot || 0) +
      (orderSums._sum.reinvest_amount || 0) -
      totalPurchaseSpend
  );
  const ownerProfitBalance = Math.round(orderSums._sum.owner_take_amount || 0);
  const inventoryAssetValue = Math.round(
    materials.reduce((s, m) => s + Math.max(0, m.current_stock) * m.cost_price, 0)
  );

  return {
    storeName,
    outerBoxFee,
    shopeeFeePercent,
    reinvestPercent,
    waEnabled: settingsMap[SETTING_WA_ENABLED] !== "false",
    waStoreInfo: settingsMap[SETTING_WA_STORE_INFO]?.trim() || DEFAULT_WA_STORE_INFO,
    waGatewayUrl: settingsMap[SETTING_WA_GATEWAY_URL]?.trim() || "",
    waGatewayToken: settingsMap[SETTING_WA_GATEWAY_TOKEN]?.trim() || "",
    editionSummaries,
    lowStock,
    fefoSoon,
    surplusMaterials,
    revolvingCapital,
    ownerProfitBalance,
    inventoryAssetValue,
    totalOmzet: Math.round(orderSums._sum.total_price || 0),
    paidOrderCount: orderSums._count,
    activeOrderCount,
  };
}

export function normalizeWaPhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === SIMULATOR_PHONE) return SIMULATOR_PHONE;
  const noJid = trimmed.replace(/@.*/, "");
  const digits = noJid.replace(/\D/g, "");
  if (!digits) return trimmed;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

function buildConsultantFallback(
  question: string,
  ctx: Awaited<ReturnType<typeof getPeekaBoxContext>>
): string {
  const q = question.toLowerCase();
  const topEdition = ctx.editionSummaries[0];
  const lowNames = ctx.lowStock.map((m) => `${m.name} (${m.current_stock} ${m.unit})`).join(", ");
  const fefoNames = ctx.fefoSoon.map((m) => `${m.name} (${m.days_left} hari)`).join(", ");

  if (q.includes("stok") || q.includes("restock") || q.includes("expired") || q.includes("edisi")) {
    const lines = [
      ctx.lowStock.length > 0
        ? `Prioritas restock saat ini: ${lowNames}.`
        : "Semua stok bahan baku masih di atas batas minimum aman.",
      ctx.fefoSoon.length > 0
        ? `Item mendekati expired (<=30 hari): ${fefoNames} — cocok dibundling ke promo flash sale agar cepat keluar.`
        : "Tidak ada item makanan yang mendekati expired dalam 30 hari ke depan.",
      ctx.surplusMaterials.length > 0
        ? `Stok berlebih yang bisa diracik jadi edisi baru: ${ctx.surplusMaterials
            .map((s) => `${s.name} (${s.current_stock} ${s.unit})`)
            .join(", ")}.`
        : "",
    ].filter(Boolean);
    return lines.join("\n\n");
  }

  if (q.includes("margin") || q.includes("harga") || q.includes("profit") || q.includes("modal")) {
    const edLines = ctx.editionSummaries
      .filter((e) => e.is_active)
      .map(
        (e) =>
          `• ${e.name}: Jual ${formatRupiah(e.selling_price)} | HPP ${formatRupiah(e.hpp)} | Margin ${e.marginPercent}% (${formatRupiah(e.marginAmount)}) | Ready ${e.maxStock} pcs`
      )
      .join("\n");
    return `Ringkasan kondisi kas & margin ${BRAND_NAME} saat ini:\nModal Berputar: ${formatRupiah(ctx.revolvingCapital)} | Saldo Profit Owner: ${formatRupiah(ctx.ownerProfitBalance)} (aturan ${ctx.reinvestPercent}% reinvest / ${100 - ctx.reinvestPercent}% owner, fee Shopee ${ctx.shopeeFeePercent}%).\n\n${edLines || "Belum ada edisi aktif."}`;
  }

  return `Halo Owner! Berikut ringkasan cepat ${BRAND_NAME} (${BRAND_SLOGAN}): ada ${ctx.editionSummaries.filter((e) => e.is_active).length} edisi aktif, ${ctx.activeOrderCount} pesanan sedang diproses, Modal Berputar ${formatRupiah(ctx.revolvingCapital)}, dan ${ctx.lowStock.length} item stok menipis.${topEdition ? ` Edisi utama "${topEdition.name}" punya stok ready ${topEdition.maxStock} paket dengan margin ${topEdition.marginPercent}%.` : ""} Tanyakan spesifik soal stok, harga jual, atau strategi promo ya!`;
}

export async function askPeekaMinConsultant(params: {
  message: string;
  history?: ChatTurn[];
}) {
  const ctx = await getPeekaBoxContext();

  const systemInstruction = `Kamu adalah "PeekaMin", Asisten AI & Konsultan Bisnis Operasional khusus untuk Owner toko hampers custom "${ctx.storeName}" dengan slogan "${BRAND_SLOGAN}".
Gaya bahasa: Bahasa Indonesia profesional tapi hangat, langsung ke inti (actionable), terstruktur rapi, dan berbasis data nyata toko di bawah ini. Jangan pernah mengarang angka yang tidak ada di data.

DATA REAL-TIME TOKO ${BRAND_NAME.toUpperCase()}:
- Total Omzet Terbayar (${ctx.paidOrderCount} order): ${formatRupiah(ctx.totalOmzet)}
- Pesanan Aktif di Antrean/Packing: ${ctx.activeOrderCount} order
- Saldo Modal Berputar (Revolving Capital): ${formatRupiah(ctx.revolvingCapital)}
- Saldo Profit Bersih Owner: ${formatRupiah(ctx.ownerProfitBalance)}
- Total Nilai Aset Stok Gudang: ${formatRupiah(ctx.inventoryAssetValue)}
- Pengaturan Bisnis: Fee Shopee ${ctx.shopeeFeePercent}%, Rasio Reinvestasi Profit ${ctx.reinvestPercent}%, Tambahan Kardus Pelapis Luar ${formatRupiah(ctx.outerBoxFee)}

DAFTAR EDISI HAMPERS:
${JSON.stringify(ctx.editionSummaries)}

STOK MENIPIS (current <= min_alert):
${JSON.stringify(ctx.lowStock)}

STOK MAKANAN MENDEKATI EXPIRED (<=30 hari):
${JSON.stringify(ctx.fefoSoon)}

STOK ISI HAMPERS MELIMPAH:
${JSON.stringify(ctx.surplusMaterials)}`;

  const aiRes = await generateTextWithGemini({
    systemInstruction,
    history: params.history?.slice(-12),
    message: params.message,
    temperature: 0.55,
  });

  if (aiRes.text) {
    return {
      reply: aiRes.text,
      usedAi: true,
      context: ctx,
    };
  }

  return {
    reply: buildConsultantFallback(params.message, ctx),
    usedAi: false,
    notice: aiRes.notice,
    context: ctx,
  };
}

async function lookupOrderStatusForWa(senderPhone: string, incomingMessage: string) {
  const codeMatch = incomingMessage.match(/PKB-[A-Z0-9-]+/i);
  if (codeMatch) {
    return prisma.order.findFirst({
      where: { order_number: { equals: codeMatch[0].toUpperCase(), mode: "insensitive" } },
      select: {
        order_number: true,
        status: true,
        edition_name_snapshot: true,
        courier: true,
        tracking_number: true,
      },
    });
  }

  if (senderPhone !== SIMULATOR_PHONE && senderPhone.length >= 8) {
    const tail = senderPhone.slice(-8);
    return prisma.order.findFirst({
      where: { recipient_phone: { contains: tail } },
      orderBy: { created_at: "desc" },
      select: {
        order_number: true,
        status: true,
        edition_name_snapshot: true,
        courier: true,
        tracking_number: true,
      },
    });
  }

  return null;
}

function formatStatusLabelWa(status: string): string {
  switch (status) {
    case "PENDING_PAYMENT":
      return "menunggu konfirmasi pembayaran";
    case "NEED_ASSEMBLY":
      return "masuk antrean perakitan";
    case "IN_PROGRESS":
      return "sedang dikemas tim packing";
    case "READY_TO_SHIP":
      return "sudah selesai dipacking dan siap dikirim";
    case "SHIPPED":
      return "sudah dikirim";
    case "CANCELLED":
      return "dibatalkan";
    case "RETURNED":
      return "diretur";
    default:
      return status;
  }
}

function buildNaturalWaFallback(params: {
  message: string;
  originUrl?: string;
  ctx: Awaited<ReturnType<typeof getPeekaBoxContext>>;
  matchedOrder: Awaited<ReturnType<typeof lookupOrderStatusForWa>>;
}): string {
  const m = params.message.toLowerCase();
  const base = params.originUrl?.replace(/\/+$/, "") || "";
  const activeEditions = params.ctx.editionSummaries.filter((e) => e.is_active);
  const firstEdition = activeEditions[0];

  if (params.matchedOrder && (m.includes("status") || m.includes("resi") || m.includes("kirim") || m.includes("sampai") || m.includes("pkb-"))) {
    const resiInfo = params.matchedOrder.tracking_number
      ? ` Resi ${params.matchedOrder.courier || ""}nya ${params.matchedOrder.tracking_number} ya kak.`
      : "";
    return `Halo kak! Pesanan ${params.matchedOrder.order_number} (${params.matchedOrder.edition_name_snapshot}) sekarang statusnya ${formatStatusLabelWa(params.matchedOrder.status)}.${resiInfo} Kakak juga bisa pantau langsung di ${base}/cek-pesanan ya.`;
  }

  if (m.includes("lacak") || m.includes("cek") || m.includes("paket") || m.includes("resi") || m.includes("status")) {
    return `Siap kak, untuk cek progres pesanan atau nomor resi tinggal masukkan nomor order/WA di ${base}/cek-pesanan ya kak. Kalau mau saya bantu cekkan langsung, boleh kirim nomor order PKB-nya di sini.`;
  }

  if (m.includes("order") || m.includes("pesan") || m.includes("beli") || m.includes("checkout") || m.includes("link")) {
    if (firstEdition) {
      return `Boleh banget kak! Silakan isi form pesanannya & unggah screenshot bukti transfer di ${base}/order/${firstEdition.slug} ya (statusnya menunggu verifikasi mutasi Owner). Kalau butuh bantuan langsung atau request khusus, cukup ketik "Chat Admin" di sini ya kak!`;
    }
  }

  if (m.includes("kardus") || m.includes("pelapis") || m.includes("bubble") || m.includes("aman")) {
    return `Tenang kak, paket standar sudah pakai air pillow dan bubble wrap luar 1 meter biar aman di jalan. Kalau mau ekstra aman buat kado jarak jauh, bisa tambah Kardus Pelapis Luar cuma +${formatRupiah(params.ctx.outerBoxFee)} aja kak.`;
  }

  if (activeEditions.length > 0) {
    const sample = activeEditions
      .slice(0, 2)
      .map((e) => `${e.name} (${formatRupiah(e.selling_price)}, ${e.maxStock > 0 ? `ready ${e.maxStock} pax` : "PO"})`)
      .join(" dan ");
    return `Halo kak! Saat ini yang lagi ready ada ${sample}, sudah termasuk gratis kartu ucapan custom juga lho. Kakak lagi cari hampers buat acara apa nih biar aku bantu pilihkan?`;
  }

  return `Halo kak, selamat datang di ${BRAND_NAME} — ${BRAND_SLOGAN}! Boleh cerita dulu lagi cari hampers buat momen apa dan budget kisaran berapa ya kak?`;
}

export async function replyAsPeekaMinWa(params: {
  senderPhone: string;
  incomingMessage: string;
  historyLimit?: number;
  forceEnabled?: boolean;
  originUrl?: string;
}) {
  const senderPhone = normalizeWaPhone(params.senderPhone);
  const incomingMessage = params.incomingMessage.trim();
  const historyLimit = params.historyLimit ?? 10;

  const [ctx, recentDesc, matchedOrder, convState] = await Promise.all([
    getPeekaBoxContext(),
    prisma.waChatHistory.findMany({
      where: { sender_phone: senderPhone },
      orderBy: { created_at: "desc" },
      take: historyLimit,
    }),
    lookupOrderStatusForWa(senderPhone, incomingMessage),
    prisma.waConversationState.findUnique({
      where: { sender_phone: senderPhone },
    }),
  ]);

  const now = new Date();
  const isPausedByTakeover = Boolean(
    convState?.paused_until && convState.paused_until.getTime() > now.getTime()
  );

  if (!params.forceEnabled && (!ctx.waEnabled || isPausedByTakeover)) {
    // Tetap simpan pesan masuk customer ke wa_chat_logs agar tampil di Live Monitor saat admin take-over
    await prisma.waChatHistory.create({
      data: {
        sender_phone: senderPhone,
        role: "user",
        message: incomingMessage,
      },
    });
    return {
      replied: false,
      disabled: !ctx.waEnabled,
      paused: isPausedByTakeover,
      pausedUntil: isPausedByTakeover ? convState?.paused_until?.toISOString() ?? null : null,
      sender: senderPhone,
      reply: null as string | null,
      usedAi: false,
      notice: isPausedByTakeover
        ? "Bot PeekaMin dijeda sementara karena Owner sedang menangani chat ini."
        : "Auto-reply WA PeekaMin sedang dinonaktifkan oleh Owner.",
    };
  }

  // Handoff otomatis saat pembeli mengetik "Chat Admin"
  const wantsHumanAdmin = /\bchat\s+admin\b/i.test(incomingMessage);
  if (wantsHumanAdmin) {
    const handoffReply = `Siap kak! Pesan kakak sudah kami sambungkan ke admin manusia ${ctx.storeName}. Silakan tulis pertanyaan atau request khususnya di sini ya, tim kami akan segera membalas 😊`;
    const pauseUntil = new Date(Date.now() + 60 * 60 * 1000);
    if (!params.forceEnabled && senderPhone !== SIMULATOR_PHONE) {
      await setWaPausedUntil(senderPhone, pauseUntil);
    }
    await prisma.waChatHistory.create({
      data: { sender_phone: senderPhone, role: "user", message: incomingMessage },
    });
    await prisma.waChatHistory.create({
      data: { sender_phone: senderPhone, role: "assistant", message: handoffReply },
    });
    return {
      replied: true,
      disabled: false,
      paused: false,
      pausedUntil: pauseUntil.toISOString(),
      sender: senderPhone,
      reply: handoffReply,
      usedAi: false,
      notice: "Handoff ke admin manusia aktif (bot PeekaMin dijeda 60 menit).",
    };
  }

  const history: ChatTurn[] = [...recentDesc]
    .reverse()
    .map((row) => ({
      role: row.role === "assistant" ? "assistant" : "user",
      message: row.message,
    }));

  const origin = params.originUrl?.replace(/\/+$/, "") || "";
  const activeCatalog = ctx.editionSummaries
    .filter((e) => e.is_active)
    .map((e) => ({
      nama: e.name,
      harga: formatRupiah(e.selling_price),
      stok_siap_kirim: e.maxStock > 0 ? `${e.maxStock} paket ready` : "habis / perlu PO",
      deskripsi: e.description || "-",
      link_order: `${origin}/order/${e.slug}`,
    }));

  const systemInstruction = `Kamu adalah "PeekaMin", admin manusia toko hampers custom "${ctx.storeName}" dengan slogan "${BRAND_SLOGAN}" yang membalas chat WhatsApp pembeli.
Saat menyapa pertama kali atau memperkenalkan toko bila relevan, perkenalkan diri sebagai admin dari ${ctx.storeName} ("${BRAND_SLOGAN}").

ATURAN GAYA BICARA (WAJIB DIPATUHI):
1. Balas layaknya admin manusia di WhatsApp yang ramah, hangat, dan solutif (bahasa Indonesia kasual sopan seperti "Halo kak", "Siap kak", "Boleh banget kak").
2. DILARANG menggunakan template kaku, pembuka bertele-tele, atau daftar berpoin-poin panjang kecuali pembeli meminta daftar lengkap.
3. Balas SINGKAT, PADAT, dan MENGALIR dalam 1–3 kalimat singkat yang langsung menjawab pertanyaan atau konteks obrolan sebelumnya.
4. Jangan menempelkan link order atau link cek resi di setiap balasan. HANYA berikan link form order (/order/[slug]) jika pembeli menanyakan cara pesan atau bilang mau order, dan HANYA berikan link lacak (${origin}/cek-pesanan) jika pembeli menanyakan status paket atau nomor resi.
5. Setiap mengarahkan pemesanan/pembayaran WA, sampaikan agar pembeli mengunggah screenshot bukti transfer di form order atau mengirimkannya di chat (pesanan berstatus menunggu verifikasi mutasi Owner), dan beri tahu bahwa pembeli dapat mengetik "Chat Admin" kapan saja jika ingin bicara langsung dengan admin manusia.
6. Gunakan HANYA data katalog, stok, dan harga nyata di bawah ini. Jangan pernah mengarang produk, diskon, atau stok palsu.
7. Tentang proteksi pengiriman: standar paket sudah memakai pelindung dalam & bubble wrap luar; pembeli bisa memilih tambahan Kardus Pelapis Luar (+${formatRupiah(ctx.outerBoxFee)}) saat checkout.

INFO TOKO TAMBAHAN:
${ctx.waStoreInfo}

KATALOG EDISI AKTIF SAAT INI:
${JSON.stringify(activeCatalog)}

${matchedOrder ? `DATA PESANAN TERKAIT PEMBELI INI: ${JSON.stringify({ ...matchedOrder, status_label: formatStatusLabelWa(matchedOrder.status) })}` : ""}`;

  const aiRes = await generateTextWithGemini({
    systemInstruction,
    history,
    message: incomingMessage,
    temperature: 0.7,
  });

  const replyText =
    aiRes.text ||
    buildNaturalWaFallback({
      message: incomingMessage,
      originUrl: origin,
      ctx,
      matchedOrder,
    });

  // Simpan pesan user terlebih dahulu, lalu balasan PeekaMin agar urutan created_at konsisten
  await prisma.waChatHistory.create({
    data: {
      sender_phone: senderPhone,
      role: "user",
      message: incomingMessage,
    },
  });
  await prisma.waChatHistory.create({
    data: {
      sender_phone: senderPhone,
      role: "assistant",
      message: replyText,
    },
  });

  return {
    replied: true,
    disabled: false,
    paused: false,
    pausedUntil: null as string | null,
    sender: senderPhone,
    reply: replyText,
    usedAi: aiRes.usedAi,
    notice: aiRes.notice,
  };
}

export interface WaMonitorLogItem {
  id: string;
  sender_phone: string;
  role: "user" | "assistant";
  message: string;
  created_at: string;
}

export async function setWaPausedUntil(
  rawPhone: string,
  pausedUntil: Date | null
): Promise<string | null> {
  const senderPhone = normalizeWaPhone(rawPhone);
  const saved = await prisma.waConversationState.upsert({
    where: { sender_phone: senderPhone },
    update: { paused_until: pausedUntil },
    create: { sender_phone: senderPhone, paused_until: pausedUntil },
  });
  return saved.paused_until ? saved.paused_until.toISOString() : null;
}

export async function getWaMonitorLogs(sinceIso?: string): Promise<{
  logs: WaMonitorLogItem[];
  customerNames: Record<string, string>;
  pausedUntilByPhone: Record<string, string>;
}> {
  const sinceDate = sinceIso ? new Date(sinceIso) : null;
  const isValidSince = sinceDate && !Number.isNaN(sinceDate.getTime());
  const now = new Date();

  const [rows, orders, convStates] = await Promise.all([
    prisma.waChatHistory.findMany({
      where: {
        sender_phone: { not: SIMULATOR_PHONE },
        ...(isValidSince ? { created_at: { gte: sinceDate } } : {}),
      },
      orderBy: { created_at: "asc" },
      take: isValidSince ? 100 : 500,
    }),
    isValidSince
      ? Promise.resolve([])
      : prisma.order.findMany({
          where: { recipient_phone: { not: null } },
          select: { recipient_phone: true, recipient_name: true, sender_name: true },
          orderBy: { created_at: "desc" },
          take: 200,
        }),
    prisma.waConversationState.findMany({
      where: {
        sender_phone: { not: SIMULATOR_PHONE },
        paused_until: { gt: now },
      },
    }),
  ]);

  const customerNames: Record<string, string> = {};
  for (const o of orders) {
    if (!o.recipient_phone) continue;
    const norm = normalizeWaPhone(o.recipient_phone);
    const tail = norm.slice(-8);
    if (tail && !customerNames[tail]) {
      customerNames[tail] = o.sender_name || o.recipient_name;
    }
  }

  const pausedUntilByPhone: Record<string, string> = {};
  for (const s of convStates) {
    if (s.paused_until && s.paused_until.getTime() > now.getTime()) {
      pausedUntilByPhone[s.sender_phone] = s.paused_until.toISOString();
    }
  }

  return {
    logs: rows.map((r) => ({
      id: r.id,
      sender_phone: r.sender_phone,
      role: r.role === "assistant" ? "assistant" : "user",
      message: r.message,
      created_at: r.created_at.toISOString(),
    })),
    customerNames,
    pausedUntilByPhone,
  };
}

export async function sendWaGatewayMessage(params: {
  targetPhone: string;
  message: string;
}): Promise<{ sent: boolean; status?: number; notice?: string }> {
  const settings = await prisma.appSetting.findMany({
    where: { key: { in: [SETTING_WA_GATEWAY_URL, SETTING_WA_GATEWAY_TOKEN] } },
  });
  const map = Object.fromEntries(settings.map((s) => [s.key, s.value]));

  const token =
    map[SETTING_WA_GATEWAY_TOKEN]?.trim() ||
    process.env.FONNTE_TOKEN?.trim() ||
    process.env.WA_GATEWAY_TOKEN?.trim() ||
    "";
  const gatewayUrl =
    map[SETTING_WA_GATEWAY_URL]?.trim() ||
    process.env.WA_GATEWAY_URL?.trim() ||
    "https://api.fonnte.com/send";

  if (!token) {
    console.error("Konfigurasi token WA Gateway (FONNTE_TOKEN / pengaturan database) belum tersedia.");
    return {
      sent: false,
      notice:
        "Balasan tersimpan di Live Monitor, namun token Fonnte/WA Gateway belum diatur.",
    };
  }

  try {
    const isWablas = gatewayUrl.toLowerCase().includes("wablas");
    const payload = isWablas
      ? { phone: params.targetPhone, message: params.message }
      : { target: params.targetPhone, message: params.message };

    const res = await fetch(gatewayUrl, {
      method: "POST",
      headers: {
        Authorization: token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    console.log("Status kirim Fonnte:", res.status);

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("Error respon Fonnte:", res.status, errText);
      return {
        sent: false,
        status: res.status,
        notice: `Balasan tersimpan di monitor, namun WA Gateway merespons ${res.status}${errText ? `: ${errText.slice(0, 80)}` : ""}.`,
      };
    }

    return { sent: true, status: res.status };
  } catch (err: unknown) {
    console.error("Gagal koneksi kirim Fonnte:", err);
    return {
      sent: false,
      notice: `Balasan tersimpan di monitor, namun gagal kirim ke WA Gateway (${err instanceof Error ? err.message : "network error"}).`,
    };
  }
}
