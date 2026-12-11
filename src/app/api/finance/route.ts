import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { findPurchaseLogsSafe } from "@/lib/finance";
import { OrderStatus } from "@prisma/client";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json(
      { error: "Laporan keuangan & Laba Bersih hanya dapat diakses oleh Owner." },
      { status: 403 }
    );
  }

  const [orders, expenses, stockLogs, capexAssets, purchaseLogs, materials] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: {
          notIn: [OrderStatus.CANCELLED, OrderStatus.RETURNED, OrderStatus.PENDING_PAYMENT],
        },
      },
      orderBy: { created_at: "desc" },
    }),
    prisma.operationalExpense.findMany({ orderBy: { expense_date: "desc" } }),
    prisma.stockLog.findMany({
      take: 30,
      include: { raw_material: true, order: true },
      orderBy: { created_at: "desc" },
    }),
    prisma.capexAsset.findMany(),
    findPurchaseLogsSafe(50),
    prisma.rawMaterial.findMany(),
  ]);

  const omzet = orders.reduce((s, o) => s + o.total_price, 0);
  const hppUsed = orders.reduce((s, o) => s + o.hpp_snapshot, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = omzet - hppUsed - totalExpenses;
  const totalCapex = capexAssets.reduce((s, a) => s + a.purchase_price * a.quantity, 0);
  const totalPurchaseSpend = purchaseLogs.reduce((s, p) => s + p.total_cost, 0);
  const revolvingCapital =
    orders.reduce((s, o) => s + o.hpp_snapshot + o.reinvest_amount, 0) - totalPurchaseSpend;
  const ownerProfitBalance = orders.reduce((s, o) => s + o.owner_take_amount, 0);
  const inventoryAssetValue = Math.round(
    materials.reduce((s, m) => s + Math.max(0, m.current_stock) * m.cost_price, 0)
  );

  return NextResponse.json({
    summary: {
      omzet,
      hppUsed,
      totalExpenses,
      netProfit,
      totalCapex,
      paidOrderCount: orders.length,
      revolvingCapital,
      ownerProfitBalance,
      inventoryAssetValue,
      totalPurchaseSpend,
    },
    expenses,
    stockLogs,
    purchaseLogs,
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat mencatat pengeluaran." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const title = String(body.title || "").trim();
    const category = String(body.category || "OTHER").trim();
    const amount = Number(body.amount || 0);
    const expense_date = body.expense_date ? new Date(body.expense_date) : new Date();
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!title || amount <= 0) {
      return NextResponse.json({ error: "Judul dan nominal biaya wajib diisi." }, { status: 400 });
    }

    const created = await prisma.operationalExpense.create({
      data: { title, category, amount, expense_date, notes },
    });

    return NextResponse.json({ expense: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal menyimpan pengeluaran.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
