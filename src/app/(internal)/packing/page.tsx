import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionAccessState } from "@/lib/auth";
import {
  AIR_PILLOW_SKU,
  buildOrderRequirements,
  OUTER_BOX_SKU,
  OUTER_BUBBLE_SKU,
} from "@/lib/bom";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { resolveStoreName } from "@/lib/brand";
import ErpShell from "@/components/ErpShell";
import PackerTodoView, { PackerAccessBlockedCard } from "@/components/PackerTodoView";

export const dynamic = "force-dynamic";

export default async function PackingPage() {
  const access = await getSessionAccessState();
  if (!access.ok) {
    if (access.reason === "UNAUTHENTICATED") redirect("/");
    return <PackerAccessBlockedCard reason={access.reason} message={access.message} />;
  }
  const user = access.user;

  const [settingsRows, outerBox, outerBubble, airPillow, queueOrders] = await Promise.all([
    prisma.appSetting.findMany(),
    prisma.rawMaterial.findUnique({ where: { sku_code: OUTER_BOX_SKU } }),
    prisma.rawMaterial.findUnique({ where: { sku_code: OUTER_BUBBLE_SKU } }),
    prisma.rawMaterial.findUnique({ where: { sku_code: AIR_PILLOW_SKU } }),
    prisma.order.findMany({
      where: {
        payment_status: PaymentStatus.APPROVED,
        OR: [
          { status: OrderStatus.NEED_ASSEMBLY, claimed_by_id: null },
          { status: OrderStatus.IN_PROGRESS, claimed_by_id: user.id },
        ],
      },
      include: {
        edition: {
          include: {
            items: { include: { raw_material: true } },
          },
        },
      },
      orderBy: { created_at: "asc" },
    }),
  ]);

  const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));
  const storeName = resolveStoreName(settingsMap.store_name);

  const serializePackerOrder = (o: (typeof queueOrders)[number]) => {
    const { requirements } = buildOrderRequirements({
      editionItems: o.edition.items,
      quantity: o.quantity,
      useOuterBox: o.use_outer_box,
      outerBoxMaterial: outerBox,
      outerBubbleMaterial: outerBubble,
      airPillowMaterial: airPillow,
    });

    return {
      id: o.id,
      order_number: o.order_number,
      channel: o.channel,
      status: o.status,
      edition_name_snapshot: o.edition_name_snapshot,
      quantity: o.quantity,
      use_outer_box: o.use_outer_box,
      sender_name: o.sender_name,
      recipient_name: o.recipient_name,
      courier: o.courier,
      tracking_number: o.tracking_number,
      wish_card_text: o.wish_card_text,
      buyer_notes: o.buyer_notes,
      special_note: o.special_note,
      deadline_at: o.deadline_at ? o.deadline_at.toISOString() : null,
      checklist_items: requirements.map((r) => ({
        raw_material_id: r.raw_material.id,
        sku_code: r.raw_material.sku_code,
        name: r.raw_material.name,
        category: r.raw_material.category,
        unit: r.raw_material.unit,
        stock_type: r.raw_material.stock_type,
        qty_needed: r.qty_needed,
        source: r.source,
      })),
    };
  };

  const availableOrders = queueOrders
    .filter((o) => o.status === OrderStatus.NEED_ASSEMBLY)
    .sort((a, b) => {
      const da = a.deadline_at ? a.deadline_at.getTime() : Number.MAX_SAFE_INTEGER;
      const db = b.deadline_at ? b.deadline_at.getTime() : Number.MAX_SAFE_INTEGER;
      if (da !== db) return da - db;
      return a.created_at.getTime() - b.created_at.getTime();
    })
    .map(serializePackerOrder);
  const myOrders = queueOrders
    .filter((o) => o.status === OrderStatus.IN_PROGRESS)
    .map(serializePackerOrder);

  return (
    <ErpShell user={user} storeName={storeName}>
      <PackerTodoView
        packerName={user.full_name}
        initialAvailableOrders={availableOrders}
        initialMyOrders={myOrders}
      />
    </ErpShell>
  );
}
