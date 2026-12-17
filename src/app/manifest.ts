import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FocusGTD — Produtividade GTD com IA & MCP",
    short_name: "FocusGTD",
    description:
      "Sistema GTD customizável estilo Microsoft To Do com servidor MCP integrado.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f6f8",
    theme_color: "#2564cf",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
