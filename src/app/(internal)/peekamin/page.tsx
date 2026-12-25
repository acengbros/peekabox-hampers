import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getOfficialOwnerIds } from "@/lib/auth";
import {
  getPeekaBoxContext,
  getWaMonitorLogs,
  SIMULATOR_PHONE,
} from "@/lib/peekamin";
import ErpShell from "@/components/ErpShell";
import PeekaminClient from "@/components/PeekaminClient";

export const dynamic = "force-dynamic";

export default async function PeekaminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "OWNER") redirect("/packing");

  const [ctx, simMessages, monitorData, officialIds] = await Promise.all([
    getPeekaBoxContext(),
    prisma.waChatHistory.findMany({
      where: { sender_phone: SIMULATOR_PHONE },
      orderBy: { created_at: "asc" },
      take: 40,
    }),
    getWaMonitorLogs(),
    getOfficialOwnerIds(),
  ]);

  const isOfficialOwner = officialIds.includes(user.id);

  return (
    <ErpShell user={user} storeName={ctx.storeName}>
      <PeekaminClient
        isOfficialOwner={isOfficialOwner}
        snapshot={{
          storeName: ctx.storeName,
          activeEditionsCount: ctx.editionSummaries.filter((e) => e.is_active).length,
          lowStockCount: ctx.lowStock.length,
          fefoCount: ctx.fefoSoon.length,
          revolvingCapital: ctx.revolvingCapital,
          activeOrderCount: ctx.activeOrderCount,
        }}
        initialWaSettings={{
          waEnabled: ctx.waEnabled,
          storeInfo: ctx.waStoreInfo,
          waGatewayUrl: ctx.waGatewayUrl,
          hasWaGatewayToken: Boolean(
            ctx.waGatewayToken ||
              process.env.WA_GATEWAY_TOKEN?.trim() ||
              process.env.FONNTE_TOKEN?.trim()
          ),
        }}
        initialSimulatorMessages={simMessages.map((m) => ({
          id: m.id,
          role: m.role === "assistant" ? "assistant" : "user",
          message: m.message,
          created_at: m.created_at.toISOString(),
        }))}
        initialMonitorLogs={monitorData.logs}
        initialCustomerNames={monitorData.customerNames}
        initialPausedByPhone={monitorData.pausedUntilByPhone}
      />
    </ErpShell>
  );
}
