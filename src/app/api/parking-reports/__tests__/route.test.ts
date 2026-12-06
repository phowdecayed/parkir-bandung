import { beforeEach, describe, expect, it, vi } from "vitest";

const rows: Record<string, unknown>[] = [];
let failInsert = false;

function table() {
  let filterId: string | null = null;
  const api = {
    insert: async (row: Record<string, unknown>) => {
      if (failInsert) return { error: { message: "boom" } };
      rows.push({ ...row });
      return { error: null };
    },
    select: () => api,
    neq: () => api,
    order: () => api,
    limit: async () => ({ data: rows, error: null }),
    eq: (_c: string, v: string) => {
      filterId = v;
      return api;
    },
    single: async () => {
      const row = rows.find((r) => r.id === filterId);
      return row
        ? { data: row, error: null }
        : { data: null, error: { message: "none" } };
    },
    update: (patch: Record<string, unknown>) => {
      const u = {
        eq: (_c: string, v: string) => {
          const row = rows.find((r) => r.id === v);
          if (row) Object.assign(row, patch);
          return u;
        },
        select: () => u,
        single: async () => ({
          data: rows.find((r) => r.id === filterId) ?? null,
          error: null,
        }),
      };
      filterId = null;
      const origEq = u.eq;
      u.eq = (c: string, v: string) => {
        filterId = v;
        return origEq(c, v);
      };
      return u;
    },
  };
  return api;
}

const client = { from: () => table() };
let admin: typeof client | null = client;

vi.mock("@/lib/supabase", () => ({
  getSupabaseAdminClient: () => admin,
  getSupabaseServerClient: () => admin,
}));

import { GET, PATCH, POST } from "../route";

const valid = {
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

function req(method: string, body: unknown, ip = "1.1.1.1") {
  return new Request("http://x/api/parking-reports", {
    method,
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  rows.length = 0;
  failInsert = false;
  admin = client;
});

describe("/api/parking-reports dengan Supabase", () => {
  it("POST menyimpan dan menandai mode supabase", async () => {
    const res = await POST(req("POST", valid, "2.2.2.2"));
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.mode).toBe("supabase");
    expect(rows).toHaveLength(1);
    expect(rows[0].zone_id).toBe("pusat");
  });

  it("POST gagal simpan mengembalikan 502, bukan sukses palsu", async () => {
    failInsert = true;
    const res = await POST(req("POST", valid, "3.3.3.3"));
    expect(res.status).toBe(502);
  });

  it("PATCH menaikkan suara dan memverifikasi pada 3 konfirmasi", async () => {
    const created = await (await POST(req("POST", valid, "4.4.4.4"))).json();
    const id = created.report.id;
    await PATCH(req("PATCH", { id, vote: "confirm" }, "5.5.5.5"));
    const res = await PATCH(req("PATCH", { id, vote: "confirm" }, "5.5.5.5"));
    const json = await res.json();
    expect(json.mode).toBe("supabase");
    expect(json.report.confirmationsCount).toBe(3);
    expect(json.report.status).toBe("verified");
  });

  it("PATCH menolak vote tidak valid dan id tak dikenal", async () => {
    expect(
      (await PATCH(req("PATCH", { id: "x", vote: "spam" }, "6.6.6.6"))).status,
    ).toBe(400);
    expect(
      (
        await PATCH(
          req("PATCH", { id: "tidak-ada", vote: "confirm" }, "6.6.6.6"),
        )
      ).status,
    ).toBe(404);
  });

  it("POST dibatasi 5 per jendela per IP", async () => {
    let last = 0;
    for (let i = 0; i < 6; i++)
      last = (await POST(req("POST", valid, "7.7.7.7"))).status;
    expect(last).toBe(429);
  });

  it("GET mengembalikan laporan dari basis data", async () => {
    await POST(req("POST", valid, "8.8.8.8"));
    const json = await (await GET()).json();
    expect(json.mode).toBe("supabase");
    expect(json.reports[0].name).toBe("Parkiran Uji");
  });
});

describe("/api/parking-reports tanpa Supabase", () => {
  it("jatuh ke local_demo tanpa menulis ke mana pun", async () => {
    admin = null;
    const res = await POST(req("POST", valid, "9.9.9.9"));
    expect(res.status).toBe(201);
    expect((await res.json()).mode).toBe("local_demo");
    expect(rows).toHaveLength(0);
    expect((await (await GET()).json()).mode).toBe("local_demo");
  });
});
