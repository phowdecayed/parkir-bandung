import { describe, expect, it } from "vitest";
import {
  evaluateTariff,
  formatParkingSpotTariff,
  referenceTariff,
  spotFacilityGroup,
  spotPlaceKind,
  validateParkingReport,
  zoneIdAt,
} from "@/lib/parking-reports";
import { formatHourlyTariff, getOffStreetTariffSchedule } from "@/lib/regulations";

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

  it("beralih dari Kepwal ke Perwal tepat pada 26 Desember pukul 00.00 WIB", () => {
    const before = getOffStreetTariffSchedule(Date.parse("2026-12-25T16:59:59.999Z"));
    const after = getOffStreetTariffSchedule(Date.parse("2026-12-25T17:00:00.000Z"));

    expect(before.general).toEqual({
      motor: { min: 1500, max: 1500 },
      mobil: { min: 3000, max: 3000 },
    });
    expect(after.general.motor).toEqual({ min: 3000, max: 5000 });
    expect(after.general.mobil).toEqual({ min: 4000, max: 7000 });

    const report = {
      name: "Parkir mal",
      zoneId: "pusat",
      placeKind: "gedung",
      fee: "paid",
      motorRate: 2000,
      mobilRate: 4000,
    } as const;
    expect(evaluateTariff(report, before)).toBe("melebihi");
    expect(evaluateTariff(report, after)).toBe("sesuai");
    expect(referenceTariff("pusat", "tepi_jalan", "mobil", { schedule: before }))
      .toEqual(referenceTariff("pusat", "tepi_jalan", "mobil", { schedule: after }));
  });

  it("memakai tarif jam pertama dan berikutnya untuk fasilitas khusus", () => {
    const schedule = getOffStreetTariffSchedule(Date.parse("2026-12-25T16:59:59.999Z"));
    const context = { name: "Parkir Stasiun Bandung", schedule };
    const motor = referenceTariff("pusat", "pelataran", "motor", context);
    const mobil = referenceTariff("pusat", "pelataran", "mobil", context);

    expect(motor).toMatchObject({ min: 1500, max: 1500, nextHour: { min: 1000, max: 1000 } });
    expect(mobil).toMatchObject({ min: 2000, max: 2000, nextHour: { min: 1500, max: 1500 } });
    expect(formatHourlyTariff(mobil!)).toBe("Rp2.000 jam pertama · Rp1.500/jam berikutnya");
    expect(referenceTariff("pusat", "pelataran", "mobil", {
      ...context,
      schedule: getOffStreetTariffSchedule(Date.parse("2026-12-25T17:00:00.000Z")),
    })).toMatchObject({ min: 3000, max: 5000, nextHour: { min: 1500, max: 3000 } });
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

  it("membedakan tarif yang dilaporkan, gratis, dan acuan per kendaraan", () => {
    const schedule = getOffStreetTariffSchedule(Date.parse("2026-12-25T16:59:59.999Z"));
    const spot = {
      ...base,
      name: "Parkir warga",
      category: "osm_lot",
      source: "community",
      tariffKnown: true,
      motorRateMin: 2000,
      motorRateMax: 2000,
    } as const;

    expect(formatParkingSpotTariff(spot, "motor", schedule)).toBe("Rp2.000/jam");
    expect(formatParkingSpotTariff(spot, "mobil", schedule)).toBe("Acuan Rp3.000/jam");
    expect(formatParkingSpotTariff({ ...spot, isFree: true }, "mobil", schedule)).toBe("Gratis");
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
