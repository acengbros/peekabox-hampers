import { prisma } from "@/lib/prisma";
import { resolveStoreName } from "@/lib/brand";
import PublicTrackOrderClient, { type TrackOrderDTO } from "@/components/PublicTrackOrderClient";

export const dynamic = "force-dynamic";

export default async function CekPesananPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const query = sp.q?.trim() || "";
  const storeSetting = await prisma.appSetting.findUnique({ where: { key: "store_name" } });

  let initialOrders: TrackOrderDTO[] = [];
  if (query) {
    const digits = query.replace(/[^\d]/g, "");
    const phoneVariants =
      digits.length >= 6
        ? [
            digits,
            digits.startsWith("62") ? `0${digits.slice(2)}` : digits,
            digits.startsWith("0") ? `62${digits.slice(1)}` : digits,
          ]
        : [];

    const rows = await prisma.order.findMany({
      where: {
        OR: [
          { order_number: { contains: query } },
          ...(phoneVariants.length > 0
            ? phoneVariants.map((ph) => ({ recipient_phone: { contains: ph } }))
            : []),
        ],
      },
      select: {
        id: true,
        order_number: true,
        status: true,
        edition_name_snapshot: true,
        quantity: true,
        use_outer_box: true,
        sender_name: true,
        recipient_name: true,
        courier: true,
        tracking_number: true,
        deadline_at: true,
        created_at: true,
        assembled_at: true,
        claimed_at: true,
        packed_at: true,
        shipped_at: true,
      },
      orderBy: { created_at: "desc" },
      take: 10,
    });

    initialOrders = rows.map((r) => ({
      ...r,
      deadline_at: r.deadline_at ? r.deadline_at.toISOString() : null,
      created_at: r.created_at.toISOString(),
      assembled_at: r.assembled_at ? r.assembled_at.toISOString() : null,
      claimed_at: r.claimed_at ? r.claimed_at.toISOString() : null,
      packed_at: r.packed_at ? r.packed_at.toISOString() : null,
      shipped_at: r.shipped_at ? r.shipped_at.toISOString() : null,
    }));
  }

  return (
    <PublicTrackOrderClient
      storeName={resolveStoreName(storeSetting?.value)}
      initialQuery={query}
      initialOrders={initialOrders}
    />
  );
}
