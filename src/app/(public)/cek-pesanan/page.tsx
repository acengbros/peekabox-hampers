import { prisma } from "@/lib/prisma";
import { resolveStoreName } from "@/lib/brand";
import PublicTrackOrderClient from "@/components/PublicTrackOrderClient";

export const dynamic = "force-dynamic";

export default async function CekPesananPage() {
  const storeSetting = await prisma.appSetting.findUnique({ where: { key: "store_name" } });

  return <PublicTrackOrderClient storeName={resolveStoreName(storeSetting?.value)} />;
}
