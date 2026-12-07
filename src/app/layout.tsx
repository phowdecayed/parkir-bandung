import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Inter, Nunito } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { PwaRegister } from "@/components/PwaRegister";
import { cn } from "@/lib/utils";

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
});

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

const SITE_URL = "https://parkir-bandung.vercel.app";
const TITLE = "Parkir Bandung: peta parkir, tarif zona, dan rambu";
const DESCRIPTION =
  "Cari tempat parkir terdekat di Kota Bandung, cek tarif zona (Perda 2/2025 dan Perwal 50/2026), dan lihat laporan rambu larangan dari warga.";

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "Parkir Bandung",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Parkir Bandung",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "/",
    siteName: "Parkir Bandung",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={cn(inter.variable, nunito.variable)}>
      <body className="font-sans antialiased">
        {children}
        <PwaRegister />
        <Analytics />
      </body>
    </html>
  );
}
