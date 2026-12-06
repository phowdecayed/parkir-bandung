import type { Metadata } from "next";
import Link from "next/link";
import {
  PARKING_DATA_UPDATED_AT,
  PARKING_DATA_UPDATED_LABEL,
  REPO_URL,
} from "@/data/data-meta";

export const metadata: Metadata = {
  title: "Tentang, sumber data, dan privasi | Parkir Bandung",
  description:
    "Asal data Parkir Bandung, batasannya, apa yang disimpan dari laporan warga, dan cara menghubungi pengelola.",
  alternates: { canonical: "/tentang" },
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function TentangPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-5 py-10 text-sm leading-relaxed">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-xs text-primary underline">
          Kembali ke peta
        </Link>
        <h1 className="text-2xl font-bold">Tentang Parkir Bandung</h1>
        <p className="text-muted-foreground">
          Peta parkir, tarif zona, dan laporan rambu untuk Kota Bandung. Proyek
          sumber terbuka dan tidak berafiliasi dengan Pemerintah Kota Bandung
          atau Dinas Perhubungan. Data terakhir disaring pada{" "}
          <time dateTime={PARKING_DATA_UPDATED_AT}>
            {PARKING_DATA_UPDATED_LABEL}
          </time>
          .
        </p>
      </header>

      <Section title="Asal data">
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>
            <strong>Titik parkir:</strong> OpenStreetMap (© OpenStreetMap
            contributors, lisensi ODbL). Belum diverifikasi ke lapangan. Lahan
            milik minimarket, SPBU, bank, dan ruko disaring; mal, stasiun,
            terminal, rumah sakit, pasar, hotel, dan kampus tetap tampil.
          </li>
          <li>
            <strong>Tarif:</strong> Perda Kota Bandung 2/2025 (tepi jalan per
            zona) dan Perwal 50/2026 (gedung dan pelataran). Angka di titik OSM
            hanya acuan, bukan tarif yang dipastikan di lokasi. Tarif khusus
            simpul transportasi, pendidikan, kesehatan, valet, dan VIP belum
            dimuat.
          </li>
          <li>
            <strong>Zona dan ruas jalan:</strong> data terbuka Kota Bandung
            &quot;Lokasi Parkir di Kota Bandung&quot; (2026), dicocokkan ke
            jalan OpenStreetMap.
          </li>
          <li>
            <strong>Rute dan pencarian:</strong> OSRM (FOSSGIS), Valhalla, dan
            Photon/Nominatim, semuanya berbasis OpenStreetMap.
          </li>
          <li>
            <strong>Laporan warga:</strong> tempat parkir baru, tarif, rambu,
            dan titik rawan dikirim pengguna. Ditandai &quot;Laporan Wargi&quot;
            dan tidak dijamin benar sampai dikonfirmasi warga lain.
          </li>
        </ul>
      </Section>

      <Section title="Batasan">
        <p>
          Cakupan OSM di beberapa mal dan simpul besar belum lengkap, jenis
          tempat (gedung atau pelataran) bergantung pada penandaan OSM, dan
          ketersediaan, kapasitas, jam buka, serta operator tidak tersedia.
          Jangan dijadikan rujukan hukum; cek rambu dan petugas di lokasi.
          Koridor &quot;sering ditertibkan&quot; belum diverifikasi.
        </p>
      </Section>

      <Section title="Privasi dan laporan warga">
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>Tidak ada akun, login, iklan, atau pelacak pihak ketiga.</li>
          <li>
            Laporan bersifat anonim. Yang disimpan: jenis laporan, koordinat,
            nama jalan, catatan, jumlah konfirmasi, dan waktu kirim. Nama,
            surel, dan alamat IP tidak disimpan di database.
          </li>
          <li>
            Alamat IP hanya dipakai sementara di memori server untuk membatasi
            jumlah kiriman per waktu, dan tidak ditulis ke penyimpanan.
          </li>
          <li>
            <strong>Foto rambu bersifat publik.</strong> Foto disimpan apa
            adanya di penyimpanan publik, termasuk metadata EXIF bawaan kamera
            (lokasi GPS, waktu, tipe perangkat) bila ada. Hindari memotret wajah
            atau pelat nomor, dan matikan penyimpanan lokasi pada foto bila
            tidak ingin lokasi Anda terbaca.
          </li>
          <li>
            Di perangkat Anda, laporan tempat parkir dapat disimpan sementara di
            penyimpanan lokal peramban (localStorage) agar tetap terlihat saat
            mode lokal.
          </li>
        </ul>
      </Section>

      <Section title="Kontak dan koreksi">
        <p>
          Data salah, usulan perbaikan, atau permintaan penghapusan laporan:
          buka isu di{" "}
          <a
            href={`${REPO_URL}/issues`}
            className="text-primary underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
            <span className="sr-only"> (membuka tab baru)</span>
          </a>
          . Kode sumber ada di repositori yang sama.
        </p>
      </Section>
    </main>
  );
}
