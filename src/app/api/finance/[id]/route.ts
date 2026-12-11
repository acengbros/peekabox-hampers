import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentRole, isOwner } from "@/lib/rbac";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const role = await getCurrentRole();
  if (!isOwner(role)) {
    return NextResponse.json({ error: "Hanya Owner yang dapat menghapus pengeluaran." }, { status: 403 });
  }

  await prisma.operationalExpense.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
