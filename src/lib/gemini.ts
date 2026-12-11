import { GoogleGenAI } from "@google/genai";

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10);
}

export async function generateJsonWithGemini<T>(prompt: string): Promise<{
  data: T | null;
  usedAi: boolean;
  notice?: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      data: null,
      usedAi: false,
      notice: "GEMINI_API_KEY belum diisi di .env — menggunakan mode fallback cerdas lokal.",
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return {
        data: null,
        usedAi: false,
        notice: "Respons Gemini kosong — dialihkan ke fallback lokal.",
      };
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned) as T;
    return { data: parsed, usedAi: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Koneksi Gemini gagal";
    return {
      data: null,
      usedAi: false,
      notice: `Gemini tidak terjangkau (${msg}) — menggunakan fallback lokal.`,
    };
  }
}
