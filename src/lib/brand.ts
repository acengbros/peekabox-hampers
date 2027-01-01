export const BRAND_NAME = "PeekaBoox";
export const BRAND_SLOGAN = "Gifts that keep on giving";
export const BRAND_TITLE = `${BRAND_NAME} — ${BRAND_SLOGAN}`;

export const STORE_WA_NUMBER = "6285111375028";
export const STORE_WA_DISPLAY = "+6285111375028";
export const STORE_WA_URL = `https://wa.me/${STORE_WA_NUMBER}`;
export const STORE_INSTAGRAM_HANDLE = "@hi.peekaboox";
export const STORE_INSTAGRAM_URL = "https://instagram.com/hi.peekaboox";
export const STORE_TIKTOK_HANDLE = "@hi.peekaboox";
export const STORE_TIKTOK_URL = "https://tiktok.com/@hi.peekaboox";
export const STORE_EMAIL = "peekaboox.id@gmail.com";
export const STORE_EMAIL_URL = `mailto:${STORE_EMAIL}`;
export const STORE_QRIS_IMAGE = "/qris.jpg";

export const DEFAULT_PAYMENT_INFO =
  "QRIS PeekaBoox (a.n. PEEK A BOOX) — bayar setelah total + ongkir dikonfirmasi admin di WhatsApp, lalu kirim bukti transfer di WhatsApp";

/**
 * Mengembalikan nomor WhatsApp admin resmi dalam format 62... dan menimpa placeholder lama.
 */
export function resolveAdminWaNumber(raw?: string | null): string {
  const digits = (raw || "").replace(/[^\d]/g, "");
  if (!digits) return STORE_WA_NUMBER;
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  if (normalized === "6281234567890" || normalized === "6285161167881") {
    return STORE_WA_NUMBER;
  }
  return normalized;
}

/**
 * Mengembalikan true jika toko sedang dalam mode "Segera Buka".
 */
export function isStoreComingSoon(raw?: string | null): boolean {
  return (raw || "").trim().toLowerCase() === "true";
}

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
