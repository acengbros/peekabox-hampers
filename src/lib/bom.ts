import type { RawMaterial, Edition, EditionItem } from "@prisma/client";

export const OUTER_BOX_SKU = "PKG-KARDUS-LUAR";
export const OUTER_BUBBLE_SKU = "PKG-BUBBLE-LUAR";
export const AIR_PILLOW_SKU = "PKG-AIR-PILLOW";
export const DEFAULT_OUTER_BOX_FEE = 3000;
export const BUBBLE_WITH_OUTER_BOX_METERS = 0.3;
export const BUBBLE_NO_OUTER_BOX_METERS = 1.0;

export type EditionWithItems = Edition & {
  items: (EditionItem & {
    raw_material: RawMaterial;
  })[];
};

export interface EditionMetrics {
  hpp: number;
  marginAmount: number;
  marginPercent: number;
  maxStock: number;
  bottleneck: {
    sku_code: string;
    name: string;
    possible_units: number;
    current_stock: number;
    qty_needed: number;
    unit: string;
  } | null;
}

export function computeEditionMetrics(edition: EditionWithItems): EditionMetrics {
  if (!edition.items || edition.items.length === 0) {
    return {
      hpp: 0,
      marginAmount: edition.selling_price,
      marginPercent: edition.selling_price > 0 ? 100 : 0,
      maxStock: 0,
      bottleneck: null,
    };
  }

  let hpp = 0;
  let minPossible = Infinity;
  let bottleneck: EditionMetrics["bottleneck"] = null;

  for (const item of edition.items) {
    hpp += item.qty_needed * item.raw_material.cost_price;
    const possible =
      item.qty_needed > 0
        ? Math.max(0, Math.floor(item.raw_material.current_stock / item.qty_needed))
        : 0;

    if (possible < minPossible) {
      minPossible = possible;
      bottleneck = {
        sku_code: item.raw_material.sku_code,
        name: item.raw_material.name,
        possible_units: possible,
        current_stock: item.raw_material.current_stock,
        qty_needed: item.qty_needed,
        unit: item.raw_material.unit,
      };
    }
  }

  const roundedHpp = Math.round(hpp);
  const marginAmount = Math.round(edition.selling_price - roundedHpp);
  const marginPercent =
    edition.selling_price > 0 ? Number(((marginAmount / edition.selling_price) * 100).toFixed(1)) : 0;

  return {
    hpp: roundedHpp,
    marginAmount,
    marginPercent,
    maxStock: minPossible === Infinity ? 0 : minPossible,
    bottleneck,
  };
}

export interface MaterialRequirement {
  raw_material: RawMaterial;
  qty_needed: number;
  source: "RECIPE" | "CONDITIONAL_PACKING" | "BOTH";
}

/**
 * Menggabungkan kebutuhan bahan baku dari resep edisi + aturan packing kondisional:
 * - Selalu memastikan 1 Air Pillow di dalam per paket (tanpa double-count jika sudah ada di resep)
 * - Tanpa kardus luar: +1.0m Bubble Wrap Luar per paket
 * - Dengan kardus luar: +1 pcs Kardus Pelapis Luar & +0.3m Bubble Wrap Luar per paket
 */
export function buildOrderRequirements(params: {
  editionItems: (EditionItem & { raw_material: RawMaterial })[];
  quantity: number;
  useOuterBox: boolean;
  outerBoxMaterial: RawMaterial | null;
  outerBubbleMaterial: RawMaterial | null;
  airPillowMaterial?: RawMaterial | null;
}): { requirements: MaterialRequirement[]; totalHpp: number } {
  const {
    editionItems,
    quantity,
    useOuterBox,
    outerBoxMaterial,
    outerBubbleMaterial,
    airPillowMaterial,
  } = params;
  const map = new Map<string, MaterialRequirement>();

  const addReq = (
    material: RawMaterial,
    qty: number,
    source: "RECIPE" | "CONDITIONAL_PACKING"
  ) => {
    if (qty <= 0) return;
    const existing = map.get(material.id);
    if (existing) {
      existing.qty_needed = Number((existing.qty_needed + qty).toFixed(4));
      if (existing.source !== source) {
        existing.source = "BOTH";
      }
    } else {
      map.set(material.id, {
        raw_material: material,
        qty_needed: Number(qty.toFixed(4)),
        source,
      });
    }
  };

  for (const item of editionItems) {
    addReq(item.raw_material, item.qty_needed * quantity, "RECIPE");
  }

  if (airPillowMaterial && !map.has(airPillowMaterial.id)) {
    addReq(airPillowMaterial, 1 * quantity, "CONDITIONAL_PACKING");
  }

  if (useOuterBox) {
    if (outerBoxMaterial) {
      addReq(outerBoxMaterial, 1 * quantity, "CONDITIONAL_PACKING");
    }
    if (outerBubbleMaterial) {
      addReq(outerBubbleMaterial, BUBBLE_WITH_OUTER_BOX_METERS * quantity, "CONDITIONAL_PACKING");
    }
  } else {
    if (outerBubbleMaterial) {
      addReq(outerBubbleMaterial, BUBBLE_NO_OUTER_BOX_METERS * quantity, "CONDITIONAL_PACKING");
    }
  }

  const requirements = Array.from(map.values());
  const totalHpp = Math.round(
    requirements.reduce((sum, req) => sum + req.qty_needed * req.raw_material.cost_price, 0)
  );

  return { requirements, totalHpp };
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatQty(value: number, unit: string): string {
  const rounded = Number.isInteger(value) ? value.toString() : Number(value.toFixed(2)).toString();
  return `${rounded} ${unit}`;
}

export function daysUntilExpiry(expiredDate: Date | string | null): number | null {
  if (!expiredDate) return null;
  const d = typeof expiredDate === "string" ? new Date(expiredDate) : expiredDate;
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}
