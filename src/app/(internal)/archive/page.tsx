import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getOfficialOwnerIds } from "@/lib/auth";
import { resolveStoreName } from "@/lib/brand";
import ErpShell from "@/components/ErpShell";
import ArchiveClient from "@/components/ArchiveClient";

export const dynamic = "force-dynamic";

function getWibDefaults() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const yearStr = parts.find((p) => p.type === "year")?.value ?? "2026";
  const monthStr = parts.find((p) => p.type === "month")?.value ?? "01";
  const dayStr = parts.find((p) => p.type === "day")?.value ?? "01";

  return {
    defaultMonth: Number(monthStr),
    defaultYear: Number(yearStr),
    defaultStartDate: `${yearStr}-${monthStr}-01`,
    defaultEndDate: `${yearStr}-${monthStr}-${dayStr}`,
  };
}

export default async function ArchivePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "OWNER") redirect("/packing");

  const officialIds = await getOfficialOwnerIds();
  if (!officialIds.includes(user.id)) {
    redirect("/dashboard");
  }

  const storeSetting = await prisma.appSetting.findUnique({
    where: { key: "store_name" },
  });

  const defaults = getWibDefaults();

  return (
    <ErpShell user={user} storeName={resolveStoreName(storeSetting?.value)}>
      <ArchiveClient {...defaults} />
    </ErpShell>
  );
}
