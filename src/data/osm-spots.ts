import type { ParkingSpot } from "@/lib/geo";
import { detectZoneAtPoint } from "@/lib/geo";
import { ZONE_METADATA } from "@/lib/regulations";
import { BANDUNG_ZONES } from "@/data/bandung-seed";
import osmRaw from "@/data/osm-parking.json";
import { isSmallBusinessLot } from "@/lib/osm-filter";

/**
 * Tempat parkir dari OpenStreetMap (© OpenStreetMap contributors, ODbL),
 * dibangun lewat scripts/build-osm-parking.py. Tarif TIDAK diketahui dari OSM, jadi
 * isVerified=false dan tariffKnown=false. Panel memilih acuan sesuai jenis
 * fasilitas dan tanggal berlaku. Hanya fee=no ditampilkan sebagai "Gratis".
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
  const zoneRef = ZONE_METADATA[zone.id];
  const motorRate = isStreet ? zoneRef.motorRatePerHour : 0;
  const mobilRate = isStreet ? zoneRef.mobilRatePerHour : 0;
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
    motorRateMin: motorRate,
    motorRateMax: motorRate,
    mobilRateMin: mobilRate,
    mobilRateMax: mobilRate,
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
