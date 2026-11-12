import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CSM Ultron",
  description: "Daily LinkedIn posts, job alerts and a CV that work for a senior Customer Success job search.",
  icons: { icon: "/csm-ultron-logo.svg", shortcut: "/csm-ultron-logo.svg", apple: "/csm-ultron-logo.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
