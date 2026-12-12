import type { Metadata } from "next";
import "./globals.css";
import { BRAND_TITLE } from "@/lib/brand";

export const metadata: Metadata = {
  title: BRAND_TITLE,
  description:
    "PeekaBoox — Gifts that keep on giving. Hampers custom elegan dengan wish card personal & pelacakan pesanan real-time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="h-full antialiased overscroll-y-none" suppressHydrationWarning>
      <body
        className="min-h-full bg-[#FFF5F8] text-[#18181B] selection:bg-[#FF85A2]/30 overscroll-y-none"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
