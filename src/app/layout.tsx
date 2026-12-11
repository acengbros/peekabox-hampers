import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PinkBox Mini-ERP | Manajemen Hampers Custom Berbasis Edisi",
  description:
    "Mini-ERP operasional, BOM dinamis, stok bahan baku, fulfillment & thermal print untuk bisnis hampers custom.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="h-full antialiased" suppressHydrationWarning>
      <body
        className="min-h-full bg-[#FFF5F8] text-[#18181B] selection:bg-[#FF85A2]/30"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
