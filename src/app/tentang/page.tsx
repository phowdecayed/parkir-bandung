import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  GitBranch,
  Layers,
  Lock,
  MapPin,
  Receipt,
  Route,
  ShieldAlert,
  Users,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  PARKING_DATA_UPDATED_AT,
  PARKING_DATA_UPDATED_LABEL,
  REPO_URL,
} from "@/data/data-meta";
import { KEPWAL_155_2023_URL } from "@/lib/regulations";

export const metadata: Metadata = {
  title: "Tentang, sumber data, dan privasi | Parkir Bandung",
  description:
    "Asal data Parkir Bandung, batasannya, apa yang disimpan dari laporan warga, dan cara menghubungi pengelola.",
  alternates: { canonical: "/tentang" },
};

const DATA_SOURCES = [
  {
    icon: MapPin,
    title: "Titik parkir",
    badge: "OpenStreetMap (ODbL)",
    description:
      "Bersumber dari OpenStreetMap dan belum diverifikasi ke lapangan. Lahan milik minimarket, SPBU, bank, dan ruko disaring; mal, stasiun, terminal, rumah sakit, pasar, hotel, dan kampus tetap tampil.",
  },
  {
    icon: Receipt,
    title: "Tarif parkir",
    badge: "Tarif acuan",
    source: KEPWAL_155_2023_URL,
    description:
      "Tarif tepi jalan mengikuti Perda 2/2025. Tarif motor dan mobil di gedung dan pelataran mengikuti Kepwal 551/Kep.155-Dishub/2023 hingga 25 Desember 2026, lalu beralih ke Perwal 50/2026 mulai 26 Desember 2026 pukul 00.00 WIB. Angka pada titik OSM merupakan acuan, termasuk untuk fasilitas pendidikan, kesehatan, dan simpul transportasi.",
  },
  {
    icon: Layers,
    title: "Zona & parkir tepi jalan",
    badge: "Data Terbuka Bandung (2026)",
    description:
      "Zona, posisi, dan keterangan parkir tepi jalan bersumber dari data Dishub Kota Bandung (2026). Pin menunjukkan perkiraan lokasi pada ruas yang berhasil dicocokkan ke OpenStreetMap.",
  },
  {
    icon: Route,
    title: "Rute & pencarian",
    badge: "OSRM · Valhalla · Photon",
    description:
      "Pencarian tempat serta estimasi jarak dan waktu tempuh jalan kaki/berkendara dihitung memakai OSRM (FOSSGIS), Valhalla, dan Photon/Nominatim berbasis OpenStreetMap.",
  },
  {
    icon: Users,
    title: "Laporan warga",
    badge: "Laporan Wargi",
    description:
      "Tempat parkir baru, koreksi tarif, rambu larangan, dan titik rawan dikirim oleh pengguna. Ditandai \"Laporan Wargi\" dan tidak dijamin benar sebelum dikonfirmasi warga lain.",
  },
] as const;

export default function TentangPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Top Bar */}
      <div className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-5 py-3">
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/" />}
          >
            <ArrowLeft className="size-4" />
            Kembali ke peta
          </Button>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="size-3.5" />
            <span>
              Data disaring{" "}
              <time dateTime={PARKING_DATA_UPDATED_AT} className="font-medium text-foreground">
                {PARKING_DATA_UPDATED_LABEL}
              </time>
            </span>
          </div>
        </div>
      </div>

      <main className="mx-auto flex max-w-4xl flex-col gap-10 px-5 py-10">
        {/* Hero */}
        <header className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Sumber Terbuka</Badge>
            <Badge variant="outline">Independen</Badge>
            <Badge variant="outline">Tanpa Pelacak</Badge>
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Tentang Parkir Bandung
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            Peta parkir, tarif zona, dan laporan rambu untuk Kota Bandung. Proyek
            ini bersifat terbuka dan tidak berafiliasi dengan Pemerintah Kota
            Bandung maupun Dinas Perhubungan.
          </p>
        </header>

        <Separator />

        {/* Data Sources Grid */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold tracking-tight">Asal data</h2>
            <p className="text-sm text-muted-foreground">
              Seluruh informasi di aplikasi ini dipadukan dari regulasi daerah,
              data terbuka, dan kontribusi warga.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {DATA_SOURCES.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="flex flex-col justify-between">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                          <Icon className="size-4" />
                        </div>
                        <CardTitle className="text-base">{item.title}</CardTitle>
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {item.badge}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                    {"source" in item && (
                      <a href={item.source} className="mt-2 block font-medium text-primary underline">
                        Lampiran tarif Kepwal 155/2023
                      </a>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Limitations Callout */}
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold tracking-tight">Batasan data</h2>
          <Alert className="border-amber-500/40 bg-amber-500/5">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" />
            <div className="flex flex-col gap-1">
              <AlertTitle className="text-sm font-semibold">
                Bukan rujukan hukum resmi di lapangan
              </AlertTitle>
              <AlertDescription className="text-sm leading-relaxed">
                Cakupan OpenStreetMap di beberapa mal dan simpul besar belum
                lengkap, jenis tempat (gedung atau pelataran) bergantung pada
                penandaan OSM, serta ketersediaan slot, kapasitas, jam buka, dan
                operator belum tersedia. Koridor &quot;sering ditertibkan&quot;
                juga belum diverifikasi—selalu cek rambu dan petugas resmi di
                lokasi.
              </AlertDescription>
            </div>
          </Alert>
        </section>

        {/* Privacy & Community Reports */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold tracking-tight">
              Privasi dan laporan warga
            </h2>
            <p className="text-sm text-muted-foreground">
              Hal yang kami simpan dan hal yang perlu diperhatikan sebelum
              mengunggah foto rambu.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <Lock className="size-4 text-primary" />
                  <CardTitle className="text-base">
                    Anonim &amp; tanpa pelacakan
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-2.5 text-sm leading-relaxed text-muted-foreground">
                  <li>
                    Tidak ada akun, login, iklan, maupun pelacak pihak ketiga.
                  </li>
                  <li>
                    Laporan bersifat anonim: hanya jenis laporan, koordinat,
                    nama jalan, catatan, jumlah konfirmasi, dan waktu kirim yang
                    disimpan. Nama, surel, dan alamat IP tidak masuk ke database.
                  </li>
                  <li>
                    Alamat IP hanya dipakai sementara di memori server untuk
                    membatasi frekuensi kiriman (rate limit).
                  </li>
                  <li>
                    Di perangkat Anda, laporan tempat parkir dapat disimpan
                    sementara di <code className="rounded bg-muted px-1 py-0.5 text-xs">localStorage</code>{" "}
                    peramban saat mode lokal.
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Alert variant="destructive" className="h-full flex-col items-start justify-start p-5">
              <div className="flex items-center gap-2">
                <ShieldAlert className="size-4 shrink-0" />
                <AlertTitle className="text-base font-semibold">
                  Foto rambu bersifat publik
                </AlertTitle>
              </div>
              <AlertDescription className="mt-1 text-sm leading-relaxed">
                Foto yang diunggah disimpan apa adanya di penyimpanan publik,
                termasuk metadata EXIF bawaan kamera (lokasi GPS, waktu, dan
                tipe perangkat) bila ada. Hindari memotret wajah atau pelat
                nomor kendaraan, dan matikan penyimpanan lokasi pada kamera bila
                tidak ingin lokasi foto terbaca.
              </AlertDescription>
            </Alert>
          </div>
        </section>

        {/* Contact & Open Source CTA */}
        <Card className="bg-muted/35">
          <CardContent className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-semibold">Kontak dan koreksi data</h2>
              <p className="text-sm text-muted-foreground">
                Menemukan data keliru, ingin mengusulkan perbaikan, atau meminta
                penghapusan laporan? Sampaikan lewat GitHub.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                variant="default"
                size="sm"
                render={
                  <a
                    href={`${REPO_URL}/issues`}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <GitBranch className="size-4" />
                Buka isu GitHub
                <ExternalLink className="size-3.5" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                render={
                  <a
                    href={REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                Kode sumber
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
