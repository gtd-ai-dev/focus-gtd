import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FocusGTD — Produtividade GTD com IA & MCP",
  description:
    "Sistema GTD customizável estilo Microsoft To Do com servidor MCP integrado para Claude Desktop, Gemini e Copilot Web.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased min-h-screen bg-[#f5f6f8] text-slate-800">
        {children}
      </body>
    </html>
  );
}
