import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PeekaBoox Owner Dashboard",
    short_name: "PeekaBoox",
    description: "PeekaBoox — Gifts that keep on giving. Panel operasional & order PeekaBoox.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#FFF5F8",
    theme_color: "#141414",
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
