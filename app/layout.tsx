import type { Metadata } from "next";
import "./globals.css";
import { InventoryProvider } from "@/components/providers/InventoryProvider";
import { AppShell } from "@/components/layout/AppShell";

export const metadata: Metadata = {
  title: "StockMind AI — Retail Inventory Decision Support",
  description:
    "Intelligent inventory management and decision-support platform for small grocery stores and mini-supermarkets.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <InventoryProvider>
          <AppShell>{children}</AppShell>
        </InventoryProvider>
      </body>
    </html>
  );
}
