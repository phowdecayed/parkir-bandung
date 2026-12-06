import { describe, expect, it } from "vitest";
import { isSmallBusinessLot } from "@/lib/osm-filter";

const lot = (name: string, access = "customers", parking = "surface") => ({
  name,
  access,
  parking,
});

describe("isSmallBusinessLot", () => {
  it("menyembunyikan usaha kecil khusus pelanggan", () => {
    for (const n of [
      "Shell Cihampelas",
      "SPBU Cibiru",
      "McDonald's Rancabolang",
      "Cimincrang (Indomaret Aljabbar)",
      "BRI Ujungberung",
      "Ruko Metro Barat",
      "BP Dago",
    ]) {
      expect(isSmallBusinessLot(lot(n)), n).toBe(true);
    }
  });

  it("mempertahankan tempat tujuan besar walau access=customers", () => {
    for (const n of [
      "Paris Van Java",
      "Summarecon Mall - Bulevar Teknopolis",
      "Stasiun Bandung",
      "Mayapada Hospital parking lot",
      "Setiabudi Market",
      "Hilton",
      "Telkom University",
      "Paskal 23",
    ]) {
      expect(isSmallBusinessLot(lot(n)), n).toBe(false);
    }
  });

  it("memakai batas kata: BPN bukan BP, Shelter bukan Shell", () => {
    expect(isSmallBusinessLot(lot("ATR/BPN Kanwil Jabar"))).toBe(false);
    expect(isSmallBusinessLot(lot("Shelter Komunitas"))).toBe(false);
  });

  it("parkir bertingkat selalu tampil, usaha kecil berakses publik tampil", () => {
    expect(isSmallBusinessLot(lot("Shell", "customers", "multi-storey"))).toBe(
      false,
    );
    expect(isSmallBusinessLot(lot("Bank Mandiri", "yes"))).toBe(false);
  });

  it("tanpa nama: hanya akses publik yang tampil", () => {
    expect(isSmallBusinessLot(lot("", "customers"))).toBe(true);
    expect(isSmallBusinessLot(lot("", ""))).toBe(false);
    expect(isSmallBusinessLot(lot("", "yes"))).toBe(false);
  });
});

describe("isSmallBusinessLot tanpa nama dengan tempat terdekat", () => {
  it("menyembunyikan lahan di samping minimarket bila akses tidak dinyatakan publik", () => {
    expect(
      isSmallBusinessLot({
        name: "",
        access: "",
        parking: "",
        near: "Indomaret",
      }),
    ).toBe(true);
  });

  it("mempertahankan lahan yang ditandai publik atau dekat tempat tujuan besar", () => {
    expect(
      isSmallBusinessLot({
        name: "",
        access: "yes",
        parking: "",
        near: "Indomaret",
      }),
    ).toBe(false);
    expect(
      isSmallBusinessLot({
        name: "",
        access: "",
        parking: "",
        near: "Stasiun Bandung",
      }),
    ).toBe(false);
    expect(
      isSmallBusinessLot({
        name: "",
        access: "",
        parking: "",
        near: "Jalan Braga",
      }),
    ).toBe(false);
  });
});
