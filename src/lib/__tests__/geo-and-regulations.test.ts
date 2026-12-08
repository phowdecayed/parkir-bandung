import { describe, expect, it } from "vitest";
import {
  formatTariffRange,
  getOnStreetZoneTariff,
  OFF_STREET_TARIFFS_PERWAL_50_2026,
  ZONE_METADATA,
} from "../regulations";
import {
  detectZoneAtPoint,
  findNearestParkingSpots,
  haversineMeters,
  isWalkingDetour,
  isWithinBandungBounds,
  rankParkingByWalkingDistance,
} from "../geo";
import { BANDUNG_ZONES } from "../../data/bandung-seed";
import { ALL_PARKING_SPOTS } from "../../data/osm-spots";

describe("Bandung Parking Regulations (Perda 2/2025 & Perwal 50/2026)", () => {
  it("returns correct on-street hourly rates per zone and vehicle", () => {
    expect(getOnStreetZoneTariff("pusat", "motor")).toBe(3000);
    expect(getOnStreetZoneTariff("pusat", "mobil")).toBe(5000);
    expect(getOnStreetZoneTariff("penyangga", "motor")).toBe(2000);
    expect(getOnStreetZoneTariff("penyangga", "mobil")).toBe(4000);
    expect(getOnStreetZoneTariff("pinggiran", "motor")).toBe(2000);
    expect(getOnStreetZoneTariff("pinggiran", "mobil")).toBe(3000);
  });

  it("includes Perwal 50/2026 off-street tariff ranges", () => {
    expect(OFF_STREET_TARIFFS_PERWAL_50_2026.motor).toEqual({
      min: 3000,
      max: 5000,
    });
    expect(OFF_STREET_TARIFFS_PERWAL_50_2026.mobil).toEqual({
      min: 4000,
      max: 7000,
    });
    expect(formatTariffRange(4000, 7000)).toBe("Rp4.000 - Rp7.000/jam");
    expect(formatTariffRange(5000, 5000)).toBe("Rp5.000/jam");
    expect(ZONE_METADATA.pusat.name).toBe("Zona Pusat Kota");
  });
});

describe("Geo utilities & Bandung Zone Detection", () => {
  it("validates coordinates inside and outside Bandung bounding box", () => {
    // Alun-alun Bandung
    expect(isWithinBandungBounds(-6.9218, 107.6071)).toBe(true);
    // Jakarta Monas (outside)
    expect(isWithinBandungBounds(-6.1754, 106.8272)).toBe(false);
    // Invalid NaN
    expect(isWithinBandungBounds(Number.NaN, 107.6)).toBe(false);
  });

  it("detects Pusat, Penyangga, and Pinggiran zones accurately", () => {
    // Braga / Alun-Alun -> Pusat
    expect(detectZoneAtPoint(-6.9175, 107.6095, BANDUNG_ZONES)?.id).toBe(
      "pusat",
    );
    // Dipati Ukur -> Penyangga
    expect(detectZoneAtPoint(-6.8906, 107.6156, BANDUNG_ZONES)?.id).toBe(
      "penyangga",
    );
    // Cibiru / Gedebage -> Pinggiran
    expect(detectZoneAtPoint(-6.9355, 107.7175, BANDUNG_ZONES)?.id).toBe(
      "pinggiran",
    );
  });

  it("computes haversine distance and sorts nearest parking spots", () => {
    const d = haversineMeters(-6.9175, 107.6095, -6.9218, 107.6071);
    expect(d).toBeGreaterThan(400);
    expect(d).toBeLessThan(700);

    const nearest = findNearestParkingSpots(
      -6.9175,
      107.6095,
      ALL_PARKING_SPOTS,
      2000,
      5,
    );
    expect(nearest.length).toBeGreaterThan(0);
    expect(nearest[0].distanceMeters).toBeLessThanOrEqual(
      nearest[nearest.length - 1].distanceMeters,
    );
  });
});

describe("isWalkingDetour", () => {
  it("menandai rute yang jauh lebih panjang dari garis lurus", () => {
    expect(isWalkingDetour(100, 1045)).toBe(true);
    expect(isWalkingDetour(300, 420)).toBe(false);
    expect(isWalkingDetour(50, 140)).toBe(false);
  });
});

describe("rankParkingByWalkingDistance", () => {
  const candidates = Array.from({ length: 8 }, (_, index) => ({
    ...ALL_PARKING_SPOTS[0],
    id: String(index),
    distanceMeters: 100 + 10 * index,
    walkingMinutes: 2,
  }));

  it("promotes a candidate beyond the first six and ranks missing routes last", () => {
    const ranked = rankParkingByWalkingDistance(
      candidates,
      [null, 600, 450, 400, 350, 340, 240, 400],
    );

    expect(ranked[0]).toMatchObject({ id: "6", distanceMeters: 240, estimatedWalk: false });
    expect(ranked.find((spot) => spot.id === "1")?.detourFromMeters).toBe(110);
    expect(ranked.at(-1)).toMatchObject({ id: "0", distanceMeters: 135, estimatedWalk: true });
  });

  it("keeps the estimated list usable when every route is unavailable", () => {
    const ranked = rankParkingByWalkingDistance(candidates, []);

    expect(ranked.every((spot) => spot.estimatedWalk)).toBe(true);
    expect(ranked.map((spot) => spot.id)).toEqual(candidates.map((spot) => spot.id));
  });
});
