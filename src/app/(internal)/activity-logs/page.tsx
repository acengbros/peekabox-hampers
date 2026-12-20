import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getOfficialOwnerIds } from "@/lib/auth";
import { resolveStoreName } from "@/lib/brand";
import ErpShell from "@/components/ErpShell";
import ActivityLogsClient from "@/components/ActivityLogsClient";

export const dynamic = "force-dynamic";

export default async function ActivityLogsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "OWNER") redirect("/packing");

  const officialOwnerIds = await getOfficialOwnerIds();
  if (!officialOwnerIds.includes(user.id)) redirect("/");

  const [logs, total, storeSetting] = await Promise.all([
    prisma.activityLog.findMany({
      orderBy: { created_at: "desc" },
      take: 30,
    }),
    prisma.activityLog.count(),
    prisma.appSetting.findUnique({ where: { key: "store_name" } }),
  ]);

  return (
    <ErpShell user={user} storeName={resolveStoreName(storeSetting?.value)}>
      <ActivityLogsClient
        initialLogs={logs.map((l) => ({
          id: l.id,
          actor_id: l.actor_id,
          actor_name: l.actor_name,
          actor_role: l.actor_role,
          action: l.action,
          entity_type: l.entity_type,
          entity_id: l.entity_id,
          description: l.description,
          created_at: l.created_at.toISOString(),
        }))}
        initialTotal={total}
      />
    </ErpShell>
  );
}
