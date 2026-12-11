import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import BmthLoginClient from "@/components/BmthLoginClient";

export const dynamic = "force-dynamic";

export default async function BmthLoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(user.role === "OWNER" ? "/dashboard" : "/packing");
  }
  return <BmthLoginClient />;
}
