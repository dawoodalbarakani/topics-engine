import type { Metadata } from "next";
import "./globals.css";
import { AdminShell } from "./admin-shell";

export const metadata: Metadata = {
  title: {
    default: "Topics Engine",
    template: "%s | Topics Engine",
  },
  description: "محرك مستقل لإدارة الموضوعات والتصنيفات والأنطولوجيا والمعرفة.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <body><AdminShell>{children}</AdminShell></body>
    </html>
  );
}
