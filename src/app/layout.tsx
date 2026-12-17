import type { Metadata, Viewport } from "next";
import { SwRegistrar } from "@/components/SwRegistrar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Foco — Produtividade com IA & MCP",
  description:
    "Gerenciador de tarefas inspirado no método Getting Things Done, estilo lista de tarefas com servidor MCP integrado para Claude Desktop, Gemini e Copilot Web.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Foco",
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
