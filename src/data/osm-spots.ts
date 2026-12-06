import type { ParkingSpot } from "@/lib/geo";
import { detectZoneAtPoint } from "@/lib/geo";
import {
  OFF_STREET_TARIFFS_PERWAL_50_2026,
  ZONE_METADATA,
} from "@/lib/regulations";
import { BANDUNG_ZONES } from "@/data/bandung-seed";
import osmRaw from "@/data/osm-parking.json";
import { isSmallBusinessLot } from "@/lib/osm-filter";

/**
 * Tempat parkir dari OpenStreetMap (© OpenStreetMap contributors, ODbL),
 * dibangun lewat scripts/build-osm-parking.py. Tarif TIDAK diketahui dari OSM, jadi
 * isVerified=false dan tariffKnown=false. Angka tarif yang terpasang hanyalah ACUAN dari
 * Perda 2/2025 (tepi jalan, per zona) atau Perwal 50/2026 (gedung/pelataran); fee=no = "Gratis".
 * Parkir "mobil" hanya melayani motor bila OSM menandainya; motorcycle_parking hanya motor.
 */
interface OsmRow {
  id: string;
  n: string;
  lat: number;
  lng: number;
  k: "car" | "motor";
  t: string;
  a: string;
  f: string;
  c: number;
  s: string;
  m: number;
  near?: string;
}

function toSpot(row: OsmRow): ParkingSpot | null {
  const zone = detectZoneAtPoint(row.lat, row.lng, BANDUNG_ZONES);
  if (!zone) return null; // di luar batas Kota Bandung
  // Lahan usaha kecil (SPBU, minimarket, bank, ruko) dan pelataran tanpa nama khusus pelanggan.
  if (
    isSmallBusinessLot({
      name: row.n,
      access: row.a,
      parking: row.t,
      near: row.near,
    })
  )
    return null;

  const isMotor = row.k === "motor";
  const isBuilding = row.t === "multi-storey" || row.t === "underground";
  const isStreet = row.t === "street_side" || row.t === "lane";
  const off = OFF_STREET_TARIFFS_PERWAL_50_2026;
  const zoneRef = ZONE_METADATA[zone.id];
  const motorRate = isStreet
    ? { min: zoneRef.motorRatePerHour, max: zoneRef.motorRatePerHour }
    : off.motor;
  const mobilRate = isStreet
    ? { min: zoneRef.mobilRatePerHour, max: zoneRef.mobilRatePerHour }
    : off.mobil;
  const baseName = isMotor ? "Parkir motor" : "Area parkir";
  const fallbackName = row.near
    ? `${baseName} dekat ${row.near}`
    : `${baseName} (tanpa nama)`;

  return {
    id: `osm-${row.id}`,
    name: row.n || fallbackName,
    category: isBuilding ? "osm_building" : isStreet ? "osm_street" : "osm_lot",
    zoneId: zone.id,
    address:
      row.s || `Zona ${ZONE_METADATA[zone.id].shortName} · data OpenStreetMap`,
    lat: row.lat,
    lng: row.lng,
    motorRateMin: motorRate.min,
    motorRateMax: motorRate.max,
    mobilRateMin: mobilRate.min,
    mobilRateMax: mobilRate.max,
    isVerified: false,
    legalBasis: "OpenStreetMap (belum diverifikasi)",
    source: "osm",
    tariffKnown: false,
    isFree: row.f === "no",
    vehicles: isMotor ? ["motor"] : row.m ? ["motor", "mobil"] : ["mobil"],
    access: row.a || undefined,
    capacity: row.c || undefined,
  };
}

const osmSpots = (osmRaw as OsmRow[])
  .map(toSpot)
  .filter((s): s is ParkingSpot => s !== null);

export const ALL_PARKING_SPOTS: ParkingSpot[] = osmSpots;
export const OSM_SPOT_COUNT = osmSpots.length;
