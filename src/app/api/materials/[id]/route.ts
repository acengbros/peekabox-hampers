import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const owner = user.role === "OWNER";

  try {
    const body = await req.json();

    // 1. Catat Waste / Barang Rusak / Selisih (StockAdjustment + OperationalExpense)
    if (body.action === "WASTE") {
      if (!owner) {
        return NextResponse.json(
          { error: "Hanya Owner yang dapat mencatat waste & kerugian stok." },
          { status: 403 }
        );
      }

      const qtyLost = Number(body.qty_lost);
      const reason = String(body.reason || "Rusak / Pecah").trim();
      const notes = body.notes ? String(body.notes).trim() : null;

      if (!Number.isFinite(qtyLost) || qtyLost <= 0) {
        return NextResponse.json(
          { error: "Jumlah barang rusak / selisih harus lebih dari 0." },
          { status: 400 }
        );
      }

      const result = await prisma.$transaction(async (tx) => {
        const existing = await tx.rawMaterial.findUnique({ where: { id } });
        if (!existing) throw new Error("Bahan tidak ditemukan.");

        const actualLost = Math.min(qtyLost, existing.current_stock);
        const newStock = Math.max(0, Number((existing.current_stock - qtyLost).toFixed(4)));
        const totalLoss = Math.round(qtyLost * existing.cost_price);

        const mat = await tx.rawMaterial.update({
          where: { id },
          data: { current_stock: newStock },
        });

        await tx.stockLog.create({
          data: {
            raw_material_id: id,
            change_qty: -actualLost,
            balance_after: newStock,
            reason: "WASTE",
            notes: `${reason}${notes ? ` — ${notes}` : ""}`,
          },
        });

        let adjustment: { total_loss: number } = { total_loss: totalLoss };
        if (tx.stockAdjustment) {
          adjustment = await tx.stockAdjustment.create({
            data: {
              raw_material_id: id,
              qty_lost: qtyLost,
              unit_cost: existing.cost_price,
              total_loss: totalLoss,
              reason,
              notes,
              created_by_name: user.full_name,
            },
          });
        } else {
          const adjId = `adj_${Date.now()}`;
          const now = new Date();
          await tx.$executeRaw`
            INSERT INTO stock_adjustments (id, raw_material_id, qty_lost, unit_cost, total_loss, reason, notes, created_by_name, created_at)
            VALUES (${adjId}, ${id}, ${qtyLost}, ${existing.cost_price}, ${totalLoss}, ${reason}, ${notes}, ${user.full_name}, ${now})
          `;
        }

        if (totalLoss > 0) {
          await tx.operationalExpense.create({
            data: {
              title: `Waste/Rusak: ${existing.name} (${qtyLost} ${existing.unit})`,
              category: "WASTE_DAMAGE",
              amount: totalLoss,
              expense_date: new Date(),
              notes: `${reason}${notes ? ` — ${notes}` : ""}`,
            },
          });
        }

        return { material: mat, adjustment };
      });

      return NextResponse.json(result);
    }

    // 2. Quick restock / kulakan (PurchaseLog + weighted avg cost) / stock opname
    if (body.action === "RESTOCK" || body.action === "ADJUST") {
      const delta = Number(body.delta_qty);
      if (!Number.isFinite(delta) || delta === 0) {
        return NextResponse.json({ error: "Jumlah perubahan stok tidak valid." }, { status: 400 });
      }

      const totalCostInput =
        body.total_cost !== undefined && body.total_cost !== null && body.total_cost !== ""
          ? Number(body.total_cost)
          : null;
      const supplier = body.supplier ? String(body.supplier).trim() : null;

      const updated = await prisma.$transaction(async (tx) => {
        const existing = await tx.rawMaterial.findUnique({ where: { id } });
        if (!existing) throw new Error("Bahan tidak ditemukan.");

        const newStock = Math.max(0, Number((existing.current_stock + delta).toFixed(4)));
        let updatedCostPrice = existing.cost_price;

        if (
          owner &&
          delta > 0 &&
          totalCostInput !== null &&
          Number.isFinite(totalCostInput) &&
          totalCostInput > 0
        ) {
          const prevInventoryVal = Math.max(0, existing.current_stock) * existing.cost_price;
          const denom = Math.max(0, existing.current_stock) + delta;
          updatedCostPrice =
            denom > 0
              ? Math.round(((prevInventoryVal + totalCostInput) / denom) * 100) / 100
              : Math.round((totalCostInput / delta) * 100) / 100;

          if (tx.purchaseLog) {
            await tx.purchaseLog.create({
              data: {
                raw_material_id: id,
                material_name: existing.name,
                unit: existing.unit,
                qty_added: delta,
                total_cost: totalCostInput,
                unit_cost: Math.round((totalCostInput / delta) * 100) / 100,
                supplier,
                notes: body.notes ? String(body.notes) : null,
                purchased_by: user.full_name,
              },
            });
          } else {
            const pId = `pur_${Date.now()}`;
            const uCost = Math.round((totalCostInput / delta) * 100) / 100;
            const pNotes = body.notes ? String(body.notes) : null;
            const now = new Date();
            await tx.$executeRaw`
              INSERT INTO purchase_logs (id, raw_material_id, material_name, unit, qty_added, total_cost, unit_cost, supplier, notes, purchased_by, purchased_at)
              VALUES (${pId}, ${id}, ${existing.name}, ${existing.unit}, ${delta}, ${totalCostInput}, ${uCost}, ${supplier}, ${pNotes}, ${user.full_name}, ${now})
            `;
          }
        }

        const mat = await tx.rawMaterial.update({
          where: { id },
          data: {
            current_stock: newStock,
            cost_price: updatedCostPrice,
          },
        });

        await tx.stockLog.create({
          data: {
            raw_material_id: id,
            change_qty: delta,
            balance_after: newStock,
            reason: delta > 0 ? "RESTOCK" : "ADJUSTMENT",
            notes: body.notes
              ? String(body.notes)
              : supplier
                ? `Kulakan dari ${supplier} (+${delta} ${existing.unit})`
                : `Update stok (${user.username})`,
          },
        });

        return mat;
      });

      return NextResponse.json({
        material: { ...updated, cost_price: owner ? updated.cost_price : null },
      });
    }

    // 3. Edit penuh hanya untuk Owner
    if (!owner) {
      return NextResponse.json(
        { error: "Hanya Owner yang dapat mengubah data master & harga modal bahan." },
        { status: 403 }
      );
    }

    const updated = await prisma.rawMaterial.update({
      where: { id },
      data: {
        name: body.name !== undefined ? String(body.name).trim() : undefined,
        category: body.category ?? undefined,
        stock_type: body.stock_type ?? undefined,
        unit: body.unit !== undefined ? String(body.unit).trim() : undefined,
        cost_price: body.cost_price !== undefined ? Number(body.cost_price) : undefined,
        current_stock: body.current_stock !== undefined ? Number(body.current_stock) : undefined,
        min_stock_alert:
          body.min_stock_alert !== undefined ? Number(body.min_stock_alert) : undefined,
        expired_date:
          body.expired_date === null || body.expired_date === ""
            ? null
            : body.expired_date
              ? new Date(body.expired_date)
              : undefined,
        notes: body.notes !== undefined ? (body.notes ? String(body.notes) : null) : undefined,
      },
    });

    return NextResponse.json({ material: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Gagal memperbarui bahan.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "OWNER") {
    return NextResponse.json({ error: "Hanya Owner yang dapat menghapus bahan." }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    await prisma.rawMaterial.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Bahan tidak bisa dihapus karena masih dipakai di resep edisi." },
      { status: 400 }
    );
  }
}
