import { describe, expect, it } from "vitest";
import {
  evaluateTariff,
  spotFacilityGroup,
  spotPlaceKind,
  validateParkingReport,
  zoneIdAt,
} from "@/lib/parking-reports";

describe("parking-reports", () => {
  it("zona pusat di Braga, null di luar kota", () => {
    expect(zoneIdAt(-6.9175, 107.6097)).toBe("pusat");
    expect(zoneIdAt(-6.88, 107.54)).toBeNull(); // Cimahi
  });
  it("vonis tarif tepi jalan zona pusat", () => {
    const base = {
      zoneId: "pusat" as const,
      placeKind: "tepi_jalan" as const,
      fee: "paid" as const,
    };
    expect(evaluateTariff({ ...base, motorRate: 3000, mobilRate: 5000 })).toBe(
      "sesuai",
    );
    expect(evaluateTariff({ ...base, motorRate: 5000, mobilRate: null })).toBe(
      "melebihi",
    );
    expect(
      evaluateTariff({
        ...base,
        fee: "free",
        motorRate: null,
        mobilRate: null,
      }),
    ).toBe("gratis");
  });
  it("validasi menolak lokasi luar kota dan tarif pada parkir gratis", () => {
    const ok = {
      kind: "new_place",
      name: "Parkiran A",
      placeKind: "pelataran",
      lat: -6.9175,
      lng: 107.6097,
      fee: "paid",
      motorRate: 3000,
      mobilRate: null,
      notes: "",
    };
    expect(validateParkingReport(ok).ok).toBe(true);
    expect(validateParkingReport({ ...ok, lat: -6.88, lng: 107.54 }).ok).toBe(
      false,
    );
    expect(validateParkingReport({ ...ok, fee: "free" }).ok).toBe(false);
  });
});

describe("jenis tempat parkir dan golongan fasilitas", () => {
  const base = {
    id: "x",
    zoneId: "pusat" as const,
    address: "",
    lat: -6.9,
    lng: 107.6,
    motorRateMin: 0,
    motorRateMax: 0,
    mobilRateMin: 0,
    mobilRateMax: 0,
    isVerified: false,
    legalBasis: "",
  };

  it("memetakan kategori ke jenis menurut Perwal 121/2022", () => {
    expect(spotPlaceKind({ ...base, name: "A", category: "osm_street" })).toBe(
      "tepi_jalan",
    );
    expect(
      spotPlaceKind({ ...base, name: "A", category: "osm_building" }),
    ).toBe("gedung");
    expect(spotPlaceKind({ ...base, name: "A", category: "osm_lot" })).toBe(
      "pelataran",
    );
  });

  it("mengenali simpul, pendidikan, dan kesehatan dari nama, bukan tepi jalan", () => {
    const lot = { ...base, category: "osm_lot" as const };
    expect(spotFacilityGroup({ ...lot, name: "Parkir Stasiun Bandung" })).toBe(
      "simpul",
    );
    expect(spotFacilityGroup({ ...lot, name: "Parkir RSUD Kota" })).toBe(
      "kesehatan",
    );
    expect(spotFacilityGroup({ ...lot, name: "Parkir Kampus ITB" })).toBe(
      "pendidikan",
    );
    expect(spotFacilityGroup({ ...lot, name: "Parkir Toko Kita" })).toBeNull();
    expect(
      spotFacilityGroup({
        ...base,
        category: "osm_street",
        name: "Jl. Stasiun",
      }),
    ).toBeNull();
  });
});
