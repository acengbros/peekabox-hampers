import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { resolveStoreName } from "@/lib/brand";
import ErpShell from "@/components/ErpShell";
import UsersClient from "@/components/UsersClient";

export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "OWNER") redirect("/packing");

  const [users, storeSetting] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        username: true,
        full_name: true,
        role: true,
        is_active: true,
        expires_at: true,
        created_by: true,
        is_flagged: true,
        flag_reason: true,
        created_at: true,
        _count: { select: { packed_orders: true } },
      },
      orderBy: [{ is_flagged: "desc" }, { role: "asc" }, { created_at: "asc" }],
    }),
    prisma.appSetting.findUnique({ where: { key: "store_name" } }),
  ]);

  return (
    <ErpShell user={user} storeName={resolveStoreName(storeSetting?.value)}>
      <UsersClient
        currentUserId={user.id}
        serverNowIso={new Date().toISOString()}
        initialUsers={users.map((u) => ({
          id: u.id,
          username: u.username,
          full_name: u.full_name,
          role: u.role,
          is_active: u.is_active,
          expires_at: u.expires_at ? u.expires_at.toISOString() : null,
          created_by: u.created_by,
          is_flagged: u.is_flagged,
          flag_reason: u.flag_reason,
          created_at: u.created_at.toISOString(),
          packed_count: u._count.packed_orders,
        }))}
      />
    </ErpShell>
  );
}
