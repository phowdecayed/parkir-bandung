import { describe, expect, it } from "vitest";
import { cleanText } from "@/lib/text";
import { isRateLimited } from "@/lib/rate-limit";
import { validateParkingReport } from "@/lib/parking-reports";
import { validateReportMetadata } from "@/lib/upload-validation";

describe("cleanText", () => {
  it("membuang karakter kontrol, pemisah baris Unicode, dan merapikan spasi", () => {
    expect(cleanText("a\u0000b\n\n c‮d e", 50)).toBe("a b c d e");
  });
  it("memotong sesuai batas dan aman untuk non-string", () => {
    expect(cleanText("x".repeat(500), 10)).toHaveLength(10);
    expect(cleanText(undefined, 10)).toBe("");
    expect(cleanText({ toString: () => "ok" }, 10)).toBe("ok");
  });
  it("tidak mengubah tanda HTML: perlindungan XSS ada di pengodean keluaran", () => {
    expect(cleanText("<img src=x onerror=alert(1)>", 100)).toBe(
      "<img src=x onerror=alert(1)>",
    );
  });
});

describe("validator memakai pembersih teks", () => {
  it("laporan parkir: nama dan catatan dibersihkan", () => {
    const r = validateParkingReport({
      kind: "new_place",
      name: "Parkiran\u0000 Uji\n",
      placeKind: "pelataran",
      lat: -6.9175,
      lng: 107.6097,
      fee: "paid",
      motorRate: 3000,
      mobilRate: null,
      notes: "a\r\nb",
    });
    expect(r.ok && r.value.name).toBe("Parkiran Uji");
    expect(r.ok && r.value.notes).toBe("a b");
  });
  it("laporan rambu: nama jalan dan catatan dibersihkan", () => {
    const r = validateReportMetadata({
      signType: "p_coret",
      vehicleScope: "semua",
      lat: -6.9175,
      lng: 107.6097,
      streetName: "Jl.\u0007 Braga",
      notes: "x‏y",
    });
    expect(r.ok && r.streetName).toBe("Jl. Braga");
    expect(r.ok && r.notes).toBe("x y");
  });
  it("enum, id, dan angka tidak bisa disisipi: nilai di luar daftar ditolak", () => {
    const base = {
      kind: "new_place",
      name: "Parkiran Uji",
      placeKind: "pelataran",
      lat: -6.9175,
      lng: 107.6097,
      fee: "paid",
      motorRate: 3000,
      mobilRate: null,
      notes: "",
    };
    expect(
      validateParkingReport({
        ...base,
        placeKind: "x'; DROP TABLE parking_reports;--",
      }).ok,
    ).toBe(false);
    expect(validateParkingReport({ ...base, fee: "paid' OR '1'='1" }).ok).toBe(
      false,
    );
    expect(validateParkingReport({ ...base, motorRate: "3000; DROP" }).ok).toBe(
      false,
    );
    expect(validateParkingReport({ ...base, lat: "-6.9; select 1" }).ok).toBe(
      false,
    );
  });
});

describe("isRateLimited", () => {
  it("membatasi per IP dan per bucket", () => {
    const mk = (ip: string) =>
      new Request("http://x", { headers: { "x-forwarded-for": ip } });
    const r = Array.from({ length: 4 }, () =>
      isRateLimited(mk("10.0.0.1"), "t", 3, 60000),
    );
    expect(r).toEqual([false, false, false, true]);
    expect(isRateLimited(mk("10.0.0.2"), "t", 3, 60000)).toBe(false);
    expect(isRateLimited(mk("10.0.0.1"), "lain", 3, 60000)).toBe(false);
  });
});
