import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { daysUntilExpiry, formatRupiah } from "@/lib/bom";
import { generateJsonWithGemini } from "@/lib/gemini";

interface AdvisorOutput {
  restock_alerts: string[];
  surplus_and_fefo_notes: string[];
  edition_ideas: {
    name: string;
    concept: string;
    items: { name: string; qty: number; unit: string; estimated_cost: number }[];
    estimated_hpp: number;
    suggested_price: number;
  }[];
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat menggunakan AI Advisor." }, { status: 403 });
  }

  const [materials, editions] = await Promise.all([
    prisma.rawMaterial.findMany({ orderBy: { current_stock: "desc" } }),
    prisma.edition.findMany({
      where: { is_archived: false },
      select: { name: true, selling_price: true },
    }),
  ]);

  const lowStock = materials.filter((m) => m.current_stock <= m.min_stock_alert);
  const fefoSoon = materials.filter((m) => {
    const d = daysUntilExpiry(m.expired_date);
    return d !== null && d <= 45;
  });

  const materialSummary = materials.map((m) => ({
    sku: m.sku_code,
    name: m.name,
    category: m.category,
    stock: m.current_stock,
    min_alert: m.min_stock_alert,
    unit: m.unit,
    cost_price: m.cost_price,
    days_to_expiry: daysUntilExpiry(m.expired_date),
  }));

  const prompt = `Kamu adalah Business Systems Architect untuk bisnis hampers custom di Indonesia.
Analisis stok bahan baku aktual berikut dan edisi aktif saat ini, lalu berikan saran restock + 2 ide edisi hampers baru untuk menghabiskan stok berlebih atau makanan mendekati expired (FEFO).

Data Bahan Baku:
${JSON.stringify(materialSummary)}

Edisi Aktif Saat Ini:
${JSON.stringify(editions)}

Kembalikan JSON dengan skema persis:
{
  "restock_alerts": ["kalimat singkat prioritas restock"],
  "surplus_and_fefo_notes": ["insight stok melimpah atau makanan mendekati expired"],
  "edition_ideas": [
    {
      "name": "Nama Edisi Baru",
      "concept": "Alasan promo/bundling berdasarkan stok saat ini",
      "items": [{"name": "Nama bahan dari data", "qty": 1, "unit": "pcs", "estimated_cost": 5500}],
      "estimated_hpp": 25000,
      "suggested_price": 59000
    }
  ]
}`;

  const aiResult = await generateJsonWithGemini<AdvisorOutput>(prompt);
  if (aiResult.data?.edition_ideas) {
    return NextResponse.json({ advisor: aiResult.data, usedAi: true });
  }

  // Fallback deterministik berbasis data stok & harga modal nyata di DB
  const box = materials.find((m) => m.sku_code === "PKG-BOX-PINK") || materials.find((m) => m.category === "PACKAGING");
  const shredded = materials.find((m) => m.sku_code === "PKG-SHREDDED-PINK");
  const wish = materials.find((m) => m.sku_code === "PKG-WISH-CARD");
  const poolItems = materials.filter((m) => m.stock_type === "POOL" && m.current_stock > 10);
  const surplusGifts = materials
    .filter((m) => m.category === "ISI_HAMPERS" && m.current_stock > m.min_stock_alert)
    .slice(0, 3);

  const bundleMaterials = [
    ...(box ? [{ mat: box, qty: 1 }] : []),
    ...(shredded ? [{ mat: shredded, qty: 25 }] : []),
    ...(wish ? [{ mat: wish, qty: 1 }] : []),
    ...fefoSoon.slice(0, 1).map((m) => ({ mat: m, qty: 1 })),
    ...surplusGifts.slice(0, 2).map((m) => ({ mat: m, qty: 1 })),
    ...(poolItems[0] ? [{ mat: poolItems[0], qty: 2 }] : []),
  ];

  // Deduplikasi berdasar id
  const seen = new Set<string>();
  const uniqueBundle = bundleMaterials.filter((b) => {
    if (seen.has(b.mat.id)) return false;
    seen.add(b.mat.id);
    return true;
  });

  const hpp = Math.round(
    uniqueBundle.reduce((s, b) => s + b.qty * b.mat.cost_price, 0)
  );
  const suggestedPrice = Math.max(29000, Math.ceil((hpp * 2.2) / 1000) * 1000 - 1000);

  const fallbackAdvisor: AdvisorOutput = {
    restock_alerts:
      lowStock.length > 0
        ? lowStock.map(
            (m) =>
              `Segera restock ${m.name} (sisa ${m.current_stock} ${m.unit}, batas min ${m.min_stock_alert} ${m.unit}).`
          )
        : ["Seluruh komponen utama saat ini berada di atas batas minimum aman."],
    surplus_and_fefo_notes: [
      ...fefoSoon.map(
        (m) =>
          `Prioritas FEFO: ${m.name} tersisa ${m.current_stock} ${m.unit} (expired H-${daysUntilExpiry(m.expired_date)}).`
      ),
      ...poolItems.map(
        (m) => `Stok POOL melimpah: ${m.name} (${m.current_stock} ${m.unit}) cocok dijadikan bonus/isi bundling.`
      ),
    ],
    edition_ideas: [
      {
        name:
          fefoSoon.length > 0
            ? "Edisi Sweet Flash Sale (FEFO)"
            : "Edisi Mini Surprise Pink",
        concept:
          fefoSoon.length > 0
            ? `Mempercepat perputaran ${fefoSoon[0].name} sebelum mendekati tanggal kadaluarsa dipadu stok surplus gudang.`
            : "Paket harga ekonomis untuk mengoptimalkan stok packaging & item POOL yang melimpah.",
        items: uniqueBundle.map((b) => ({
          name: b.mat.name,
          qty: b.qty,
          unit: b.mat.unit,
          estimated_cost: Math.round(b.qty * b.mat.cost_price),
        })),
        estimated_hpp: hpp,
        suggested_price: suggestedPrice,
      },
    ],
  };

  // Pastikan formatRupiah tetap tersedia jika dibutuhkan di log
  void formatRupiah;

  return NextResponse.json({
    advisor: fallbackAdvisor,
    usedAi: false,
    notice: aiResult.notice,
  });
}
