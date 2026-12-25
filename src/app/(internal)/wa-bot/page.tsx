import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getOfficialOwnerIds } from "@/lib/auth";
import { resolveStoreName } from "@/lib/brand";
import ErpShell from "@/components/ErpShell";
import WaBotConnectionPanel from "@/components/WaBotConnectionPanel";

export const dynamic = "force-dynamic";

export default async function WaBotConnectionPage() {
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

  return (
    <ErpShell user={user} storeName={resolveStoreName(storeSetting?.value)}>
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#141414]">
            Koneksi WhatsApp Bot
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 mt-1">
            Tautkan nomor WhatsApp PeekaBoox dan pantau status sesi Baileys secara aman
            (khusus 2 Owner resmi).
          </p>
        </div>

        <WaBotConnectionPanel />
      </div>
    </ErpShell>
  );
}
