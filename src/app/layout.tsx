import type { Metadata, Viewport } from "next";
import { SwRegistrar } from "@/components/SwRegistrar";
import "./globals.css";

export const metadata: Metadata = {
  title: "FocusGTD — Produtividade GTD com IA & MCP",
  description:
    "Sistema GTD customizável estilo Microsoft To Do com servidor MCP integrado para Claude Desktop, Gemini e Copilot Web.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "FocusGTD",
  },
};

export const viewport: Viewport = {
  themeColor: "#2564cf",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased min-h-screen bg-[#f5f6f8] text-slate-800">
        <SwRegistrar />
        {children}
      </body>
    </html>
  );
}
