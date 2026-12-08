import type { VehicleType, ZoneId } from "./regulations";
import boundaryRing from "@/data/bandung-boundary.json";
import zoneStreets from "@/data/zone-streets.json";
import zoneAreas from "@/data/zone-areas.json";

export interface ZonePolygonFeature {
  id: ZoneId;
  name: string;
  /** Outer ring coordinates in [lng, lat] GeoJSON order */
  coordinates: [number, number][];
}

export type ParkingCategory =
  | "off_street_mall"
  | "off_street_building"
  | "off_street_lot"
  | "on_street_tpe"
  | "on_street_official"
  | "osm_lot"
  | "osm_building"
  | "osm_street";

export interface ParkingSpot {
  id: string;
  name: string;
  category: ParkingCategory;
  zoneId: ZoneId;
  address: string;
  lat: number;
  lng: number;
  motorRateMin: number;
  motorRateMax: number;
  mobilRateMin: number;
  mobilRateMax: number;
  hasVip?: boolean;
  hasValet?: boolean;
  isVerified: boolean;
  legalBasis: string;
  notes?: string;
  parkingPosition?: string;
  source?: "osm" | "community" | "dishub";
  /** false bila tarif tidak diketahui (rate di atas tidak boleh ditampilkan). Default true. */
  tariffKnown?: boolean;
  /** true bila OSM menandai fee=no. */
  isFree?: boolean;
  /** Jenis kendaraan yang dilayani. Default: semua. */
  vehicles?: VehicleType[];
  /** Akses dari OSM: "customers" = khusus pengunjung tempat tersebut. */
  access?: string;
  capacity?: number;
}

export interface ParkingSpotWithDistance extends ParkingSpot {
  distanceMeters: number;
  walkingMinutes: number;
  estimatedWalk?: boolean;
  /** Jarak garis lurus (m) bila jarak jalan kaki dari rute jauh lebih panjang (jalan memutar). */
  detourFromMeters?: number;
}

export const BANDUNG_BOUNDS = {
  minLat: -7.05,
  maxLat: -6.8,
  minLng: 107.5,
  maxLng: 107.76,
} as const;

/** Batas administratif Kota Bandung (OpenStreetMap relation 13290062), ring [lng, lat]. */
export const KOTA_BANDUNG_BOUNDARY = boundaryRing as [number, number][];

export function isWithinBandungBounds(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  const inBox =
    lat >= BANDUNG_BOUNDS.minLat &&
    lat <= BANDUNG_BOUNDS.maxLat &&
    lng >= BANDUNG_BOUNDS.minLng &&
    lng <= BANDUNG_BOUNDS.maxLng;
  // Kotak kasar dulu (murah), lalu poligon batas kota agar Cimahi/Kab. Bandung tidak lolos.
  return inBox && pointInRing(lng, lat, KOTA_BANDUNG_BOUNDARY);
}

/**
 * Computes great-circle distance in meters between two WGS84 coordinates.
 */
export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateWalkingMinutes(distanceMeters: number): number {
  // Average urban walking speed ~75 meters/minute
  return Math.max(1, Math.round(distanceMeters / 75));
}

function pointInRing(
  lng: number,
  lat: number,
  ring: [number, number][],
): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

type Line = [number, number][];
const ZONE_IDS: ZoneId[] = ["pusat", "penyangga", "pinggiran"];
/** Jarak di atas ini dari ruas resmi mana pun dianggap pinggiran. */
const MAX_STREET_DISTANCE_M = 1500;

function distPointToSegmentMeters(
  lat: number,
  lng: number,
  a: [number, number],
  b: [number, number],
): number {
  const kx = 111320 * Math.cos((lat * Math.PI) / 180);
  const ky = 110574;
  const px = 0;
  const py = 0;
  const ax = (a[0] - lng) * kx;
  const ay = (a[1] - lat) * ky;
  const bx = (b[0] - lng) * kx;
  const by = (b[1] - lat) * ky;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t =
    len2 === 0
      ? 0
      : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(ax + t * dx - px, ay + t * dy - py);
}

/** Titik dalam jarak ini dari ruas resmi dianggap berada di zona ruas tersebut. */
const ON_STREET_DISTANCE_M = 60;

interface ZoneArea {
  n: string;
  z: ZoneId;
  r: [number, number][][];
}

/**
 * Zona parkir sebuah titik, berurutan:
 * 1. ruas jalan resmi terdekat (≤ 60 m): zona ruas itu;
 * 2. kelurahan yang memuat titik: zona kelurahan (mayoritas ruas resmi di dalamnya);
 * 3. selain itu, ruas resmi terdekat (≤ 1,5 km), kalau tidak ada: pinggiran.
 * Daftar ruas per zona: OpenData Kota Bandung "Lokasi Parkir di Kota Bandung" 2026
 * (dicocokkan ke jalan OpenStreetMap). Di luar batas kota hasilnya null.
 */
export function detectZoneAtPoint(
  lat: number,
  lng: number,
  zones: ZonePolygonFeature[],
): ZonePolygonFeature | null {
  if (!pointInRing(lng, lat, KOTA_BANDUNG_BOUNDARY)) return null;
  const data = zoneStreets as unknown as Record<string, Line[]>;
  let nearest: ZoneId = "pinggiran";
  let nearestDist = MAX_STREET_DISTANCE_M;
  for (const id of ZONE_IDS) {
    for (const line of data[id] ?? []) {
      for (let i = 0; i < line.length - 1; i++) {
        const d = distPointToSegmentMeters(lat, lng, line[i], line[i + 1]);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = id;
        }
      }
    }
  }
  let best = nearest;
  if (nearestDist > ON_STREET_DISTANCE_M) {
    const area = (zoneAreas as unknown as ZoneArea[]).find((a) =>
      a.r.some((ring) => pointInRing(lng, lat, ring)),
    );
    if (area) best = area.z;
  }
  return zones.find((z) => z.id === best) ?? null;
}

export function findNearestParkingSpots(
  targetLat: number,
  targetLng: number,
  spots: ParkingSpot[],
  radiusMeters = 2000,
  limit = 6,
): ParkingSpotWithDistance[] {
  return spots
    .map((spot) => {
      const distanceMeters = Math.round(
        haversineMeters(targetLat, targetLng, spot.lat, spot.lng),
      );
      return {
        ...spot,
        distanceMeters,
        walkingMinutes: estimateWalkingMinutes(distanceMeters),
      };
    })
    .filter((spot) => spot.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}

/** Rute jalan kaki dianggap memutar bila lebih dari 2x garis lurus dan selisihnya lebih dari 200 m. */
export function isWalkingDetour(
  straightMeters: number,
  routeMeters: number,
): boolean {
  return routeMeters > straightMeters * 2 && routeMeters - straightMeters > 200;
}

export const PARKING_ROUTE_CANDIDATE_LIMIT = 16;

export function rankParkingByWalkingDistance(
  candidates: ParkingSpotWithDistance[],
  routeDistances: readonly (number | null)[],
): ParkingSpotWithDistance[] {
  return candidates
    .map((spot, index) => {
      const routeDistance = routeDistances[index];
      const estimatedWalk = routeDistance == null;
      const distanceMeters = routeDistance ?? Math.round(spot.distanceMeters * 1.35);
      return {
        ...spot,
        distanceMeters,
        walkingMinutes: estimateWalkingMinutes(distanceMeters),
        estimatedWalk,
        detourFromMeters:
          !estimatedWalk && isWalkingDetour(spot.distanceMeters, distanceMeters)
            ? spot.distanceMeters
            : undefined,
      };
    })
    .sort(
      (a, b) =>
        Number(a.estimatedWalk) - Number(b.estimatedWalk) ||
        a.distanceMeters - b.distanceMeters,
    );
}
