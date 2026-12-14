import type { Metadata } from "next";
import "./globals.css";
import { ColorSchemeScript, mantineHtmlProps } from "@mantine/core";
import { OrteyoProvider } from "@/components/ui/theme";
import { ToastProvider } from "@/components/ui/toast";

export const metadata: Metadata = {
  title: "Orteyo — Identity & Business Verification Infrastructure",
  description:
    "Trust every identity. Verify every business. Identity and business verification infrastructure for applications that need to know who's really behind every account.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" {...mantineHtmlProps}>
      <head><ColorSchemeScript forceColorScheme="light" /></head>
      <body
        className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans antialiased selection:bg-[#4a8f5a]/30 selection:text-[#1a1d1a]"
        suppressHydrationWarning
      >
        <OrteyoProvider><ToastProvider>{children}</ToastProvider></OrteyoProvider>
      </body>
    </html>
  );
}
