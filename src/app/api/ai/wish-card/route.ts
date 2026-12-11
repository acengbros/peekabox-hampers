import { NextRequest, NextResponse } from "next/server";
import { generateJsonWithGemini } from "@/lib/gemini";

const FALLBACK_TEMPLATES: Record<string, ((to: string, from: string) => string[])> = {
  "Ulang Tahun": (to, from) => [
    `Happy Birthday${to ? ` ${to}` : ""}! Semoga panjang umur, sehat selalu, dan semua impianmu tercapai tahun ini!${from ? ` — ${from}` : ""}`,
    `Selamat ulang tahun${to ? `, ${to}` : ""}! Semoga hari-harimu selalu dipenuhi kebahagiaan dan keberkahan.${from ? ` Dari ${from}` : ""}`,
    `Barakallah fii umrik${to ? ` ${to}` : ""}! Sukses terus kariernya dan bahagia selalu ya!${from ? ` (${from})` : ""}`,
  ],
  Wisuda: (to, from) => [
    `Happy Graduation${to ? `, ${to}` : ""}! Bangga banget sama pencapaianmu. Semoga langkah selanjutnya makin bersinar!${from ? ` — ${from}` : ""}`,
    `Selamat atas kelulusannya${to ? ` ${to}` : ""}! Kerja kerasmu terbayar lunas. Sukses selalu di dunia baru!${from ? ` (${from})` : ""}`,
    `Congrats on your graduation${to ? `, ${to}` : ""}! Semoga ilmu yang didapat membawa berkah dan kesuksesan.${from ? ` — ${from}` : ""}`,
  ],
  Semangat: (to, from) => [
    `Semangat terus ya${to ? ` ${to}` : ""}! Kamu hebat dan pasti bisa melewati semuanya dengan baik.${from ? ` — ${from}` : ""}`,
    `Jangan lupa istirahat & jaga kesehatan${to ? `, ${to}` : ""}. Aku selalu dukung kamu dari sini!${from ? ` (${from})` : ""}`,
    `Semoga hadiah kecil ini bikin harimu lebih cerah${to ? `, ${to}` : ""}! Keep shining!${from ? ` — ${from}` : ""}`,
  ],
  Romantis: (to, from) => [
    `Terima kasih sudah selalu ada dan jadi alasan senyumku setiap hari${to ? `, ${to}` : ""}. Sayang kamu selalu!${from ? ` — ${from}` : ""}`,
    `Untuk${to ? ` ${to}` : " kamu"} yang paling spesial, semoga hari-harimu semanis hadiah ini.${from ? ` With love, ${from}` : ""}`,
    `Bersyukur banget punya kamu di hidupku${to ? `, ${to}` : ""}. Bahagia terus bareng ya!${from ? ` — ${from}` : ""}`,
  ],
  Umum: (to, from) => [
    `Hadiah kecil penuh doa baik untukmu${to ? `, ${to}` : ""}. Semoga suka dan selalu sehat ya!${from ? ` — ${from}` : ""}`,
    `Special gift${to ? ` for ${to}` : ""}! Semoga membawa senyum manis di harimu hari ini.${from ? ` From ${from}` : ""}`,
    `Terima kasih telah menjadi orang baik di hidupku${to ? `, ${to}` : ""}. Sehat & bahagia selalu!${from ? ` (${from})` : ""}`,
  ],
};

function clamp180(text: string): string {
  const clean = text.trim();
  return clean.length <= 180 ? clean : `${clean.slice(0, 177)}...`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const theme = String(body.theme || "Umum").trim();
    const to = String(body.recipientName || "").trim();
    const from = String(body.senderName || "").trim();

    const prompt = `Buat 3 opsi teks kartu ucapan (Wish Card) bahasa Indonesia yang hangat, modern, dan tulus untuk tema "${theme}".
${to ? `Nama penerima (To): ${to}` : ""}
${from ? `Nama pengirim (From): ${from}` : ""}
Aturan wajib:
- Setiap opsi HARUS maksimal 180 karakter agar muat rapi di stiker termal 50x30mm.
- Kembalikan JSON format: { "options": ["opsi 1", "opsi 2", "opsi 3"] }`;

    const aiResult = await generateJsonWithGemini<{ options: string[] }>(prompt);
    if (aiResult.data?.options && Array.isArray(aiResult.data.options) && aiResult.data.options.length > 0) {
      return NextResponse.json({
        options: aiResult.data.options.slice(0, 3).map(clamp180),
        usedAi: true,
      });
    }

    const fn = FALLBACK_TEMPLATES[theme] || FALLBACK_TEMPLATES.Umum;
    return NextResponse.json({
      options: fn(to, from).map(clamp180),
      usedAi: false,
      notice: aiResult.notice,
    });
  } catch {
    return NextResponse.json({ error: "Gagal membuat ide ucapan." }, { status: 400 });
  }
}
