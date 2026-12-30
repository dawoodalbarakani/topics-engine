import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Topics Engine",
  description: "A standalone engine for topics, taxonomies, ontologies, and knowledge relations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
