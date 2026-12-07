import { describe, expect, it } from "vitest";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  computeReportTrust,
  MAX_UPLOAD_BYTES,
  validateImageUpload,
  validateReportMetadata,
} from "../upload-validation";

describe("Geo-tag Photo Upload Validation", () => {
  it("accepts valid JPEG, PNG, and WebP magic bytes within 2 MB limit", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);

    expect(ALLOWED_IMAGE_MIME_TYPES).toEqual([
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    expect(validateImageUpload(jpeg, "image/jpeg").ok).toBe(true);
    expect(validateImageUpload(png, "image/png").ok).toBe(true);
    expect(validateImageUpload(webp, "image/webp").ok).toBe(true);
  });

  it("rejects empty (0-byte) files", () => {
    const empty = new Uint8Array([]);
    const res = validateImageUpload(empty, "image/jpeg");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("EMPTY_FILE");
  });

  it("rejects files exceeding MAX_UPLOAD_BYTES (2 MB)", () => {
    const oversized = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    oversized[0] = 0xff;
    oversized[1] = 0xd8;
    oversized[2] = 0xff;

    const res = validateImageUpload(oversized, "image/jpeg");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("FILE_TOO_LARGE");
  });

  it("rejects unsupported MIME types such as SVG or PDF", () => {
    const svg = new TextEncoder().encode("<svg onload=alert(1)></svg>");
    const res = validateImageUpload(svg, "image/svg+xml");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("INVALID_MIME_TYPE");
  });

  it("rejects spoofed MIME type when magic bytes do not match an allowed image", () => {
    const fakeJpg = new TextEncoder().encode(
      "<html><script>alert(1)</script></html>",
    );
    const res = validateImageUpload(fakeJpg, "image/jpeg");
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("INVALID_MAGIC_BYTES");
  });
});

describe("Community Report Metadata Validation", () => {
  it("accepts valid Bandung coordinates, sign type, and vehicle scope", () => {
    const res = validateReportMetadata({
      signType: "s_coret",
      vehicleScope: "mobil",
      lat: -6.9175,
      lng: 107.6095,
      streetName: "Jl. Braga",
      notes: "Rambu S coret di sebelah kanan jalan.",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.vehicleScope).toBe("mobil");
    }
  });

  it("rejects invalid vehicle scope", () => {
    const res = validateReportMetadata({
      signType: "p_coret",
      vehicleScope: "helikopter",
      lat: -6.9175,
      lng: 107.6095,
      streetName: "Jl. Braga",
      notes: "",
    });
    expect(res.ok).toBe(false);
  });

  it("computes anti-troll trust status from upvotes and downvotes", () => {
    expect(computeReportTrust(1, 0)).toEqual({
      trustScore: 1,
      status: "pending",
      confidencePercent: 100,
    });
    expect(computeReportTrust(4, 1)).toEqual({
      trustScore: 3,
      status: "verified",
      confidencePercent: 80,
    });
    expect(computeReportTrust(1, 4)).toEqual({
      trustScore: -3,
      status: "needs_review",
      confidencePercent: 20,
    });
  });

  it("rejects coordinates outside Bandung bounds", () => {
    const res = validateReportMetadata({
      signType: "p_coret",
      lat: -6.2,
      lng: 106.8,
      streetName: "Jakarta",
      notes: "",
    });
    expect(res.ok).toBe(false);
  });

  it("rejects invalid sign types", () => {
    const res = validateReportMetadata({
      signType: "unknown_type",
      lat: -6.9175,
      lng: 107.6095,
      streetName: "Jl. Braga",
      notes: "",
    });
    expect(res.ok).toBe(false);
  });
});
