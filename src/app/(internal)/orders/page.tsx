import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function OrdersRedirectPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  redirect(user.role === "OWNER" ? "/dashboard" : "/packing");
}
