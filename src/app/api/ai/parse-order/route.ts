import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { generateJsonWithGemini } from "@/lib/gemini";

interface ParsedOrderAI {
  matched_edition_id: string;
  quantity: number;
  use_outer_box: boolean;
  sender_name: string;
  recipient_name: string;
  recipient_phone: string;
  shipping_address: string;
  courier: string;
  wish_card_text: string;
  special_note: string;
}

function fallbackParseChat(
  chatText: string,
  editions: { id: string; name: string; slug: string }[]
): ParsedOrderAI {
  const lower = chatText.toLowerCase();
  const lines = chatText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const pickLine = (patterns: RegExp[]) => {
    for (const line of lines) {
      for (const p of patterns) {
        const m = line.match(p);
        if (m?.[1]) return m[1].trim();
      }
    }
    return "";
  };

  let matchedEditionId = editions[0]?.id || "";
  for (const ed of editions) {
    const clean = ed.name.toLowerCase().replace("edisi ", "").trim();
    if (lower.includes(ed.name.toLowerCase()) || lower.includes(clean)) {
      matchedEditionId = ed.id;
      break;
    }
  }

  const phoneMatch = chatText.match(/(?:\+?62|0)8[\d\s-]{7,13}/);
  const qtyMatch = chatText.match(/(\d+)\s*(?:pcs|box|paket|buah|x\b)/i);
  const useOuterBox =
    /kardus|pelapis|extra box|\+box|\+3k|\+3\.000/i.test(lower);

  const sender = pickLine([/^(?:from|pengirim|dari)\s*[:\-]\s*(.+)$/i]);
  const recipient = pickLine([/^(?:to|penerima|untuk|nama)\s*[:\-]\s*(.+)$/i]);
  const address = pickLine([/^(?:alamat|address|kirim ke)\s*[:\-]\s*(.+)$/i]);
  const courier =
    pickLine([/^(?:kurir|ekspedisi)\s*[:\-]\s*(.+)$/i]) || "SPX Express";
  const wish = pickLine([/^(?:ucapan|wish\s*card|kartu|pesan)\s*[:\-]\s*(.+)$/i]);
  const special = pickLine([
    /^(?:request|catatan|note|khusus|instruksi)\s*[:\-]\s*(.+)$/i,
  ]);

  return {
    matched_edition_id: matchedEditionId,
    quantity: qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1,
    use_outer_box: useOuterBox,
    sender_name: sender,
    recipient_name: recipient,
    recipient_phone: phoneMatch ? phoneMatch[0].replace(/[\s-]/g, "") : "",
    shipping_address: address,
    courier,
    wish_card_text: wish,
    special_note: special,
  };
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat mengakses AI parser." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const chatText = String(body.chatText || "").trim();
    if (!chatText) {
      return NextResponse.json({ error: "Teks chat tidak boleh kosong." }, { status: 400 });
    }

    const editions = await prisma.edition.findMany({
      where: { is_archived: false },
      select: { id: true, name: true, slug: true },
      orderBy: { created_at: "asc" },
    });

    const prompt = `Kamu adalah asisten admin toko hampers custom Indonesia.
Ekstrak teks chat order WhatsApp/Instagram berikut menjadi JSON valid.

Daftar Edisi Hampers aktif di database:
${editions.map((e) => `- id: "${e.id}", nama: "${e.name}", slug: "${e.slug}"`).join("\n")}

Aturan ekstraksi:
- matched_edition_id: pilih id edisi paling cocok dari daftar di atas (default "${editions[0]?.id || ""}").
- quantity: integer >= 1.
- use_outer_box: true jika pembeli minta kardus pelapis luar / extra box / +3k, selain itu false.
- sender_name: nama pengirim (From).
- recipient_name: nama penerima (To).
- recipient_phone: nomor HP/WA penerima (string kosong jika tidak ada).
- shipping_address: alamat kirim lengkap (string kosong jika tidak ada).
- courier: ekspedisi jika disebut (default "SPX Express").
- wish_card_text: isi ucapan untuk kartu ucapan saja.
- special_note: instruksi teknis packing di luar ucapan (misal: warna pita, tes lampu LED, jangan tempel nota harga). String kosong jika tidak ada.

Chat Order:
"""
${chatText}
"""`;

    const aiResult = await generateJsonWithGemini<ParsedOrderAI>(prompt);
    if (aiResult.data) {
      const validEd = editions.some((e) => e.id === aiResult.data?.matched_edition_id);
      return NextResponse.json({
        parsed: {
          ...aiResult.data,
          matched_edition_id: validEd
            ? aiResult.data.matched_edition_id
            : editions[0]?.id || "",
          quantity: Math.max(1, Number(aiResult.data.quantity || 1)),
          use_outer_box: Boolean(aiResult.data.use_outer_box),
        },
        usedAi: true,
      });
    }

    const fallback = fallbackParseChat(chatText, editions);
    return NextResponse.json({
      parsed: fallback,
      usedAi: false,
      notice: aiResult.notice,
    });
  } catch {
    return NextResponse.json({ error: "Gagal mengekstrak chat order." }, { status: 400 });
  }
}
