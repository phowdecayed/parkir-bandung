export type ZoneId = "pusat" | "penyangga" | "pinggiran";
export type VehicleType = "motor" | "mobil";

export interface ZoneInfo {
  id: ZoneId;
  name: string;
  shortName: string;
  description: string;
  motorRatePerHour: number;
  mobilRatePerHour: number;
  color: string;
  legalBasis: string;
}

/**
 * Official on-street parking zones & rates in Kota Bandung
 * per Perda Kota Bandung Nomor 2 Tahun 2025.
 */
export const ZONE_METADATA: Record<ZoneId, ZoneInfo> = {
  pusat: {
    id: "pusat",
    name: "Zona Pusat Kota",
    shortName: "Pusat Kota",
    description:
      "Kawasan inti perdagangan & protokol (Alun-Alun, Braga, Asia Afrika, Pajajaran, Peta, Karapitan, Gardujati).",
    motorRatePerHour: 3000,
    mobilRatePerHour: 5000,
    color: "#2563eb",
    legalBasis: "Perda Kota Bandung No. 2 Tahun 2025",
  },
  penyangga: {
    id: "penyangga",
    name: "Zona Penyangga Kota",
    shortName: "Penyangga",
    description:
      "Sabuk transisi & pendidikan/komersial sekunder (Dago, Dipati Ukur, Gedung Sate, Soekarno-Hatta, Cibeureum).",
    motorRatePerHour: 2000,
    mobilRatePerHour: 4000,
    color: "#0ea5e9",
    legalBasis: "Perda Kota Bandung No. 2 Tahun 2025",
  },
  pinggiran: {
    id: "pinggiran",
    name: "Zona Pinggiran Kota",
    shortName: "Pinggiran",
    description:
      "Kawasan perbatasan luar kota (Cibiru, Ujungberung, Gedebage, Ledeng, Leuwigajah).",
    motorRatePerHour: 2000,
    mobilRatePerHour: 3000,
    color: "#14b8a6",
    legalBasis: "Perda Kota Bandung No. 2 Tahun 2025",
  },
};

/**
 * Official off-street parking tariff ranges in Kota Bandung
 * per Perwal Kota Bandung Nomor 50 Tahun 2026 (effective 26 Dec 2026).
 */
export const OFF_STREET_TARIFFS_PERWAL_50_2026 = {
  motor: { min: 3000, max: 5000 },
  mobil: { min: 4000, max: 7000 },
  niaga: { min: 5000, max: 10000 },
  trukBusKecil: { min: 8000, max: 15000 },
  busBesar: { min: 25000, max: 50000, flatOption: 50000 },
  vip: { min: 25000, max: 50000 },
  valet: { min: 50000, max: 100000 },
} as const;

export const TOWING_FEES_PERDA_12_2024 = {
  motor: { tow: 245000, dailyStorage: 136000 },
  mobil: { tow: 525000, dailyStorage: 304000 },
  heavy: { tow: 1050000, dailyStorage: 304000 },
} as const;

export function getOnStreetZoneTariff(
  zoneId: ZoneId,
  vehicle: VehicleType,
): number {
  const zone = ZONE_METADATA[zoneId];
  return vehicle === "motor" ? zone.motorRatePerHour : zone.mobilRatePerHour;
}

export function formatRupiah(amount: number): string {
  return `Rp${amount.toLocaleString("id-ID")}`;
}

export function formatTariffRange(min: number, max: number): string {
  if (min === max) {
    return `${formatRupiah(min)}/jam`;
  }
  return `${formatRupiah(min)} - ${formatRupiah(max)}/jam`;
}
