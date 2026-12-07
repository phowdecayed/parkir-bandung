import { beforeEach, describe, expect, it, vi } from "vitest";

const rows: Record<string, unknown>[] = [];
let failInsert = false;

function table() {
  let filterId: string | null = null;
  let excludedStatus: string | null = null;
  const visibleRows = () => rows.filter((row) => row.status !== excludedStatus);
  const api = {
    insert: async (row: Record<string, unknown>) => {
      if (failInsert) return { error: { message: "boom" } };
      rows.push({ ...row });
      return { error: null };
    },
    select: () => api,
    neq: (_column: string, value: string) => {
      excludedStatus = value;
      return api;
    },
    order: () => api,
    limit: async () => ({ data: visibleRows(), error: null }),
    eq: (_c: string, v: string) => {
      filterId = v;
      return api;
    },
    single: async () => {
      const row = visibleRows().find((r) => r.id === filterId);
      return row
        ? { data: row, error: null }
        : { data: null, error: { message: "none" } };
    },
    update: (patch: Record<string, unknown>) => {
      const u = {
        eq: (_column: string, value: string) => {
          filterId = value;
          return u;
        },
        neq: (_column: string, value: string) => {
          excludedStatus = value;
          return u;
        },
        select: () => u,
        single: async () => {
          const row = visibleRows().find((r) => r.id === filterId);
          if (row) Object.assign(row, patch);
          return { data: row ?? null, error: null };
        },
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

  it("PATCH menandai laporan dengan tiga suara Hoaks untuk ditinjau", async () => {
    const created = await (await POST(req("POST", valid, "4.4.4.5"))).json();
    const id = created.report.id;
    for (let i = 0; i < 2; i++) {
      const response = await PATCH(req("PATCH", { id, vote: "remove" }));
      expect((await response.json()).report.status).toBe("pending");
    }
    const response = await PATCH(req("PATCH", { id, vote: "remove" }));
    expect((await response.json()).report.status).toBe("needs_review");
    const publicFeed = await (await GET()).json();
    expect(publicFeed.reports).toContainEqual(
      expect.objectContaining({ id, status: "needs_review" }),
    );
  });

  it("PATCH tidak mengaktifkan kembali laporan yang disembunyikan", async () => {
    const created = await (await POST(req("POST", valid, "4.4.4.6"))).json();
    rows[0].status = "removed";
    const response = await PATCH(
      req("PATCH", { id: created.report.id, vote: "confirm" }),
    );
    expect(response.status).toBe(404);
    expect(rows[0].status).toBe("removed");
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
