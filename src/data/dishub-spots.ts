import type { ParkingSpot } from "@/lib/geo";
import { ZONE_METADATA, type ZoneId } from "@/lib/regulations";
import streetParking from "@/data/dishub-street-parking.json";

const zones: Partial<Record<string, ZoneId>> = {
  "PUSAT KOTA": "pusat",
  "PENYANGGA KOTA": "penyangga",
  "PINGGIRAN KOTA": "pinggiran",
};

function parkingPositionLabel(angle: number): string {
  if (angle === 0) return "paralel (0°)";
  if (angle === 90) return "tegak lurus (90°)";
  return `serong (${angle}°)`;
}

export const DISHUB_STREET_PARKING_SPOTS = streetParking.rows.flatMap<ParkingSpot>(
  ({ id, name, zone, details, angles, point }) => {
    const zoneId = zones[zone];
    if (!point || !zoneId) return [];
    const tariff = ZONE_METADATA[zoneId];
    return [
      {
        id: `dishub-${id}`,
        name,
        address: `Zona ${tariff.shortName} · titik perkiraan pada ruas`,
        category: "on_street_official",
        zoneId,
        lng: point[0],
        lat: point[1],
        motorRateMin: tariff.motorRatePerHour,
        motorRateMax: tariff.motorRatePerHour,
        mobilRateMin: tariff.mobilRatePerHour,
        mobilRateMax: tariff.mobilRatePerHour,
        isVerified: false,
        tariffKnown: false,
        source: "dishub",
        legalBasis: `Open Data Kota Bandung · Dishub (${streetParking.year})`,
        parkingPosition: angles.map(parkingPositionLabel).join(" / ") || undefined,
        notes: details,
        vehicles: /khusus motor/i.test(details) ? ["motor"] : undefined,
      },
    ];
  },
);
