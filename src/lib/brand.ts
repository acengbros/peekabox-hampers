export const BRAND_NAME = "PeekaBoox";
export const BRAND_SLOGAN = "Gifts that keep on giving";
export const BRAND_TITLE = `${BRAND_NAME} — ${BRAND_SLOGAN}`;
export const DEFAULT_PAYMENT_INFO =
  "BCA 1234567890 a.n. PeekaBoox Studio • QRIS PeekaBoox tersedia (kirim bukti transfer lewat WhatsApp Admin)";

/**
 * Mengembalikan nama toko resmi `PeekaBoox` dan menimpa placeholder lama (`PinkBox` / `PeekaBox`).
 */
export function resolveStoreName(raw?: string | null): string {
  const val = raw?.trim();
  if (!val) return BRAND_NAME;
  const lower = val.toLowerCase();
  if (lower.includes("pinkbox") || lower === "peekabox" || lower === "peekabox studio") {
    return BRAND_NAME;
  }
  return val;
}
