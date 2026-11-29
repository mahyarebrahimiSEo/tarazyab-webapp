import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "تراز‌یاب | وب‌اپلیکیشن هوشمند برنامه‌ریزی و تحلیل تراز کنکور",
  description:
    "سامانه چندمستاجری برنامه‌ریزی درسی، گزارش کار یک‌تیکی، پومودورو و تحلیل تراز کنکور سراسری",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "32x32" },
    ],
    apple: "/apple-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body className="bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased transition-colors duration-state-change ease-state-change">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
