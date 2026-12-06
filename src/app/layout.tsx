import type { Metadata } from "next";
import "./globals.css";
import { Noto_Sans, Playfair_Display } from "next/font/google";
import { cn } from "@/lib/utils";

const playfairDisplayHeading = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-heading",
});

const notoSans = Noto_Sans({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Parkir Bandung — Peta Parkir Resmi, Tarif Zona & Rambu Larangan",
  description:
    "Temukan parkir resmi terdekat di Kota Bandung sesuai Perwal No. 50 Tahun 2026 & Perda No. 2 Tahun 2025, cek zona parkir, dan hindari area larangan derek.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={cn(
        "font-sans",
        notoSans.variable,
        playfairDisplayHeading.variable,
      )}
    >
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
