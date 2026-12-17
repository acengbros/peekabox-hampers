import * as XLSX from "xlsx";

export interface ParsedShopeeRow {
  order_number: string;
  product_name: string;
  variation_name: string;
  quantity: number;
  total_price: number;
  recipient_name: string;
  recipient_phone: string;
  shipping_address: string;
  courier: string;
  tracking_number: string;
  buyer_notes: string;
  special_note: string;
  detected_outer_box: boolean;
  matched_edition_id: string | null;
  already_exists?: boolean;
}

function pickCol(row: Record<string, unknown>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const exact = keys.find((k) => k.trim().toLowerCase() === cand.toLowerCase());
    if (exact && row[exact] !== undefined && row[exact] !== null) {
      return String(row[exact]).trim();
    }
  }
  for (const cand of candidates) {
    const partial = keys.find((k) => k.trim().toLowerCase().includes(cand.toLowerCase()));
    if (partial && row[partial] !== undefined && row[partial] !== null) {
      return String(row[partial]).trim();
    }
  }
  return "";
}

function parseNumber(val: string, fallback = 0): number {
  if (!val) return fallback;
  const cleaned = val.replace(/[^\d.,-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function parseShopeeSpreadsheet(
  buffer: ArrayBuffer,
  editions: { id: string; name: string; slug: string }[]
): ParsedShopeeRow[] {
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

  const results: ParsedShopeeRow[] = [];
  const seenOrderNumbers = new Set<string>();

  for (const row of rawRows) {
    const orderNumber = pickCol(row, [
      "No. Pesanan",
      "Order ID",
      "Nomor Pesanan",
      "order_number",
    ]);
    if (!orderNumber) continue;

    // Hindari duplikat order_number dalam file Shopee yang sama (misal multi-baris SKU)
    const normalizedOrderKey = orderNumber.trim().toUpperCase();
    if (seenOrderNumbers.has(normalizedOrderKey)) continue;
    seenOrderNumbers.add(normalizedOrderKey);

    const productName = pickCol(row, ["Nama Produk", "Product Name", "Produk"]);
    const variationName = pickCol(row, ["Nama Variasi", "Variation Name", "Variasi"]);
    const qtyRaw = pickCol(row, ["Jumlah", "Quantity", "Qty"]);
    const totalRaw = pickCol(row, [
      "Total Pembayaran",
      "Harga Setelah Diskon",
      "Total Harga Produk",
      "Order Total",
      "Total",
    ]);
    const recipientName =
      pickCol(row, ["Nama Penerima", "Recipient Name", "Penerima"]) || "Pembeli Shopee";
    const recipientPhone = pickCol(row, ["No. Telepon", "Phone Number", "Telepon", "HP"]);
    const shippingAddress = pickCol(row, [
      "Alamat Pengiriman",
      "Shipping Address",
      "Alamat",
    ]);
    const courier = pickCol(row, ["Opsi Pengiriman", "Kurir", "Shipping Option", "Ekspedisi"]);
    const trackingNumber = pickCol(row, ["No. Resi", "Tracking Number", "Resi"]);
    const buyerNotes = pickCol(row, [
      "Catatan dari Pembeli",
      "Catatan Pembeli",
      "Buyer Note",
      "Note",
      "Pesan",
    ]);

    const combinedText = `${productName} ${variationName} ${buyerNotes}`.toLowerCase();
    const detectedOuterBox =
      combinedText.includes("kardus") ||
      combinedText.includes("pelapis") ||
      combinedText.includes("extra box") ||
      combinedText.includes("+box") ||
      combinedText.includes("+3k") ||
      combinedText.includes("+3.000");

    // Cocokkan edisi secara otomatis berdasarkan nama variasi atau nama produk
    let matchedEditionId: string | null = null;
    const searchTarget = `${variationName} ${productName}`.toLowerCase();
    for (const ed of editions) {
      const edNameClean = ed.name.toLowerCase().replace("edisi ", "").trim();
      if (
        searchTarget.includes(ed.name.toLowerCase()) ||
        searchTarget.includes(edNameClean) ||
        searchTarget.includes(ed.slug.toLowerCase().replace("-", " "))
      ) {
        matchedEditionId = ed.id;
        break;
      }
    }

    if (!matchedEditionId && editions.length > 0) {
      matchedEditionId = editions[0].id;
    }

    const isTechnicalNote =
      /pita|lampu|led|tes|warna|bubble|kardus|jangan|req/i.test(buyerNotes);

    results.push({
      order_number: orderNumber,
      product_name: productName,
      variation_name: variationName,
      quantity: Math.max(1, Math.round(parseNumber(qtyRaw, 1))),
      total_price: Math.max(0, parseNumber(totalRaw, 0)),
      recipient_name: recipientName,
      recipient_phone: recipientPhone,
      shipping_address: shippingAddress,
      courier,
      tracking_number: trackingNumber,
      buyer_notes: buyerNotes,
      special_note: isTechnicalNote ? buyerNotes : "",
      detected_outer_box: detectedOuterBox,
      matched_edition_id: matchedEditionId,
    });
  }

  return results;
}
