import { NextResponse } from "next/server";
import {
  estimateWalkingMinutes,
  haversineMeters,
  isWithinBandungBounds,
} from "@/lib/geo";

export interface RouteResponse {
  source: "osrm" | "fallback";
  profile: "foot" | "driving";
  distanceMeters: number;
  durationMinutes: number;
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
}

interface ProviderRoute {
  distance: number; // meter
  duration: number; // detik
  geometry: { type: "LineString"; coordinates: [number, number][] };
}

async function fetchOsrm(url: string): Promise<ProviderRoute | null> {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    code?: string;
    routes?: ProviderRoute[];
  };
  const route = data.routes?.[0];
  return data.code === "Ok" && route ? route : null;
}

/** Decode polyline berpresisi 6 digit (format Valhalla) ke [lng, lat]. */
function decodePolyline6(str: string): [number, number][] {
  const out: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < str.length) {
    for (const axis of [0, 1]) {
      let result = 0;
      let shift = 0;
      let byte: number;
      do {
        byte = str.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 0) lat += delta;
      else lng += delta;
    }
    out.push([lng / 1e6, lat / 1e6]);
  }
  return out;
}

async function fetchValhalla(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  profile: "foot" | "driving",
): Promise<ProviderRoute | null> {
  const query = {
    locations: [
      { lat: fromLat, lon: fromLng },
      { lat: toLat, lon: toLng },
    ],
    costing: profile === "foot" ? "pedestrian" : "auto",
  };
  const res = await fetch(
    `https://valhalla1.openstreetmap.de/route?json=${encodeURIComponent(JSON.stringify(query))}`,
    {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    },
  );
  if (!res.ok) return null;
  const data = (await res.json()) as {
    trip?: {
      summary?: { length: number; time: number };
      legs?: Array<{ shape: string }>;
    };
  };
  const trip = data.trip;
  const shape = trip?.legs?.[0]?.shape;
  if (!trip?.summary || !shape) return null;
  const coordinates = decodePolyline6(shape);
  if (coordinates.length < 2) return null;
  return {
    distance: trip.summary.length * 1000,
    duration: trip.summary.time,
    geometry: { type: "LineString", coordinates },
  };
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX = 300;
const routeCache = new Map<string, { expires: number; body: RouteResponse }>();

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const fromLat = Number(searchParams.get("fromLat"));
  const fromLng = Number(searchParams.get("fromLng"));
  const toLat = Number(searchParams.get("toLat"));
  const toLng = Number(searchParams.get("toLng"));
  const profileParam = searchParams.get("profile");
  const profile: "foot" | "driving" =
    profileParam === "driving" ? "driving" : "foot";

  // Kaki jalan kaki: parkir -> tujuan, keduanya wajib di Bandung.
  // Kaki berkendara: lokasi pengguna (boleh dari luar Bandung, mis. Cimahi/Jakarta) -> parkir.
  const fromOk =
    profile === "driving"
      ? Number.isFinite(fromLat) &&
        Number.isFinite(fromLng) &&
        fromLat >= -7.9 &&
        fromLat <= -5.9 &&
        fromLng >= 106.3 &&
        fromLng <= 109.0
      : isWithinBandungBounds(fromLat, fromLng);
  if (!fromOk || !isWithinBandungBounds(toLat, toLng)) {
    return NextResponse.json(
      {
        error:
          "Titik tujuan rute harus di Bandung; titik awal berkendara harus di Jawa Barat.",
      },
      { status: 400 },
    );
  }

  const cacheKey = [fromLat, fromLng, toLat, toLng, profile]
    .map((v) => (typeof v === "number" ? v.toFixed(5) : v))
    .join("|");
  const cached = routeCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return NextResponse.json(cached.body);
  }

  // Penyedia berurutan. router.project-osrm.org hanya melayani profil mobil dan mengabaikan
  // segmen "foot", jadi hanya dipakai sebagai cadangan untuk berkendara. FOSSGIS punya instans
  // foot dan car terpisah; Valhalla (OSM) punya profil pedestrian/auto dan jadi cadangan kedua.
  const coords = `${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
  const osrmUrls =
    profile === "foot"
      ? [`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coords}`]
      : [
          `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coords}`,
          `https://router.project-osrm.org/route/v1/driving/${coords}`,
        ];

  const providers: Array<() => Promise<ProviderRoute | null>> = [
    ...osrmUrls.map((url) => () => fetchOsrm(url)),
    () => fetchValhalla(fromLat, fromLng, toLat, toLng, profile),
  ];

  for (const provider of providers) {
    try {
      const route = await provider();
      if (route) {
        const distanceMeters = Math.round(route.distance);
        // Kecepatan jalan kaki perkotaan ~4,2 km/jam (70 m/menit)
        const durationMinutes =
          profile === "foot"
            ? Math.max(1, Math.round(distanceMeters / 70))
            : Math.max(1, Math.round(route.duration / 60));

        const body = {
          source: "osrm",
          profile,
          distanceMeters,
          durationMinutes,
          geometry: route.geometry,
        } satisfies RouteResponse;
        if (routeCache.size >= CACHE_MAX) {
          const oldest = routeCache.keys().next().value;
          if (oldest !== undefined) routeCache.delete(oldest);
        }
        routeCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, body });
        return NextResponse.json(body);
      }
    } catch {
      // Coba penyedia berikutnya, lalu fallback Haversine
    }
  }

  const straight = Math.round(haversineMeters(fromLat, fromLng, toLat, toLng));
  const roadEstimate = Math.round(straight * 1.35);
  return NextResponse.json({
    source: "fallback",
    profile,
    distanceMeters: roadEstimate,
    durationMinutes:
      profile === "foot"
        ? estimateWalkingMinutes(roadEstimate)
        : Math.max(1, Math.round(roadEstimate / 400)),
    geometry: {
      type: "LineString",
      coordinates: [
        [fromLng, fromLat],
        [toLng, toLat],
      ],
    },
  } satisfies RouteResponse);
}
