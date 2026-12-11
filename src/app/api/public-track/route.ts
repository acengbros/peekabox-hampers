import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (!query) {
    return NextResponse.json({ orders: [] });
  }

  const digits = query.replace(/[^\d]/g, "");
  const normalizedPhoneVariants =
    digits.length >= 6
      ? [
          digits,
          digits.startsWith("62") ? `0${digits.slice(2)}` : digits,
          digits.startsWith("0") ? `62${digits.slice(1)}` : digits,
        ]
      : [];

  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { order_number: { contains: query } },
        ...(normalizedPhoneVariants.length > 0
          ? normalizedPhoneVariants.map((ph) => ({
              recipient_phone: { contains: ph },
            }))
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

  return NextResponse.json({ orders });
}
