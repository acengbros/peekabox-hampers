import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json(
      { error: "Audit riwayat barang keluar hanya dapat diakses oleh Owner." },
      { status: 403 }
    );
  }

  const from = req.nextUrl.searchParams.get("from");
  const to = req.nextUrl.searchParams.get("to");
  const material = req.nextUrl.searchParams.get("material")?.trim();
  const packer = req.nextUrl.searchParams.get("packer")?.trim();

  const fromDate = from ? new Date(`${from}T00:00:00`) : undefined;
  const toDate = to ? new Date(`${to}T23:59:59.999`) : undefined;

  const logs = await prisma.stockOutLog.findMany({
    where: {
      ...(fromDate || toDate
        ? {
            packed_at: {
              ...(fromDate ? { gte: fromDate } : {}),
              ...(toDate ? { lte: toDate } : {}),
            },
          }
        : {}),
      ...(packer ? { packed_by_name: { contains: packer } } : {}),
      ...(material
        ? {
            items: {
              some: {
                material_name: { contains: material },
              },
            },
          }
        : {}),
    },
    include: {
      items: {
        orderBy: { material_name: "asc" },
      },
    },
    orderBy: { packed_at: "desc" },
  });

  return NextResponse.json({ logs });
}
