import { redirect } from "next/navigation";

export default function EditionsRedirectPage() {
  redirect("/inventory?tab=edisi");
}
