import { describe, expect, it } from "vitest";
import {
  DEFAULT_SIGN_EXTENT_M,
  destinationPoint,
  signExtentLine,
  validateSignExtent,
} from "@/lib/sign-extent";
import { haversineMeters } from "@/lib/geo";
import { validateAmountCharged } from "@/lib/upload-validation";

describe("sign-extent", () => {
  it("titik tujuan berjarak sesuai dan searah kompas", () => {
    const [lng, lat] = destinationPoint(-6.9175, 107.6097, 90, 30);
    expect(haversineMeters(-6.9175, 107.6097, lat, lng)).toBeCloseTo(30, 0);
    expect(lng).toBeGreaterThan(107.6097); // timur
    expect(Math.abs(lat - -6.9175)).toBeLessThan(1e-6);
    const north = destinationPoint(-6.9175, 107.6097, 0, 100);
    expect(north[1]).toBeGreaterThan(-6.9175);
  });

  it("memakai 30 m bila papan tambahan tidak ada, dan jarak papan bila ada", () => {
    const base = {
      signType: "p_coret",
      lat: -6.9,
      lng: 107.6,
      headingDeg: 180,
    };
    const def = signExtentLine(base)!;
    expect(
      haversineMeters(def[0][1], def[0][0], def[1][1], def[1][0]),
    ).toBeCloseTo(DEFAULT_SIGN_EXTENT_M, 0);
    const plate = signExtentLine({ ...base, extentM: 120 })!;
    expect(
      haversineMeters(plate[0][1], plate[0][0], plate[1][1], plate[1][0]),
    ).toBeCloseTo(120, 0);
  });

  it("tidak menggambar tanpa arah atau untuk jenis lain", () => {
    expect(
      signExtentLine({ signType: "p_coret", lat: -6.9, lng: 107.6 }),
    ).toBeNull();
    expect(
      signExtentLine({
        signType: "jukir_liar",
        lat: -6.9,
        lng: 107.6,
        headingDeg: 90,
      }),
    ).toBeNull();
  });

  it("validasi arah dan jarak", () => {
    expect(validateSignExtent("p_coret", "", "")).toEqual({
      ok: true,
      headingDeg: null,
      extentM: null,
    });
    expect(validateSignExtent("s_coret", "90", "")).toEqual({
      ok: true,
      headingDeg: 90,
      extentM: null,
    });
    expect(validateSignExtent("p_coret", "90", "150")).toEqual({
      ok: true,
      headingDeg: 90,
      extentM: 150,
    });
    expect(validateSignExtent("jukir_liar", "90", "150")).toEqual({
      ok: true,
      headingDeg: null,
      extentM: null,
    });
    expect(validateSignExtent("p_coret", "400", "").ok).toBe(false);
    expect(validateSignExtent("p_coret", "abc", "").ok).toBe(false);
    expect(validateSignExtent("p_coret", "90", "2").ok).toBe(false);
    expect(validateSignExtent("p_coret", "90", "9999").ok).toBe(false);
    expect(validateSignExtent("p_coret", "90", "12.5").ok).toBe(false);
  });
});

describe("validateAmountCharged", () => {
  it("hanya berlaku untuk jukir liar dan menerima kosong", () => {
    expect(validateAmountCharged("p_coret", "5000")).toEqual({
      ok: true,
      amountCharged: null,
    });
    expect(validateAmountCharged("jukir_liar", "")).toEqual({
      ok: true,
      amountCharged: null,
    });
    expect(validateAmountCharged("jukir_liar", "5000")).toEqual({
      ok: true,
      amountCharged: 5000,
    });
  });

  it("menolak angka tidak wajar", () => {
    for (const v of ["-1", "5.5", "abc", "1000001", "1e3"]) {
      expect(validateAmountCharged("jukir_liar", v).ok, v).toBe(false);
    }
  });
});
