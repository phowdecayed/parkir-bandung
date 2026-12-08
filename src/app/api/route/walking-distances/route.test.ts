import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";

function request(sources: string[]) {
  const url = new URL("http://localhost/api/route/walking-distances");
  url.searchParams.set("to", "107.619,-6.902");
  for (const source of sources) url.searchParams.append("from", source);
  return new Request(url);
}

afterEach(() => vi.unstubAllGlobals());

it("maps the pedestrian matrix distances back to the original candidate order", async () => {
  const fetchMatrix = vi.fn(async (url: URL) => {
    expect(url.pathname).toBe(
      "/routed-foot/table/v1/foot/107.618,-6.901;107.616,-6.902;107.619,-6.902",
    );
    expect(url.searchParams.get("sources")).toBe("0;1");
    expect(url.searchParams.get("destinations")).toBe("2");
    return Response.json({ code: "Ok", distances: [[657.2], [null]] });
  });
  vi.stubGlobal("fetch", fetchMatrix);

  const response = await GET(request(["107.618,-6.901", "106,-6", "107.616,-6.902"]));

  expect(fetchMatrix).toHaveBeenCalledOnce();
  expect(await response.json()).toEqual({ distances: [657, null, null] });
});

it("reports provider failure so the client can show estimates", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));

  const response = await GET(request(["107.618,-6.901"]));

  expect(response.status).toBe(502);
});
