import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import { ClaudeMark, DevMark, ThemeScript } from "@reinas/ui";
import "./globals.css";

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Reinas ID",
  description: "Acesso único aos produtos Reinas",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={jetBrainsMono.variable}
      data-theme="dark"
      suppressHydrationWarning
    >
      <head>
        <ThemeScript />
      </head>
      <body className="flex min-h-screen flex-col">
        <main className="flex-1">{children}</main>
        <footer className="border-t border-[var(--border)] px-4 py-4 text-xs text-[var(--muted-foreground)] md:px-8">
          <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-center gap-2">
            <span>Criado por</span>
            <DevMark size={14} aria-label="dev" className="shrink-0" />
            <span className="font-semibold text-[var(--foreground)]">
              reinasdev
            </span>
            <span>com</span>
            <ClaudeMark size={14} aria-label="Claude" className="shrink-0" />
            <span className="font-semibold text-[var(--foreground)]">
              claude
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
