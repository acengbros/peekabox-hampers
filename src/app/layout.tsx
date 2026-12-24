import type { Metadata } from "next";
import { Fredoka, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { BRAND_TITLE } from "@/lib/brand";

const fredoka = Fredoka({
  subsets: ["latin"],
  variable: "--font-fredoka",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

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
    <html
      lang="id"
      className={`${fredoka.variable} ${jakarta.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full bg-[#FFF6F9] text-[#3D1C2A] selection:bg-[#FF85A2]/35"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
