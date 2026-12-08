import { isWithinBandungBounds, PARKING_ROUTE_CANDIDATE_LIMIT } from "@/lib/geo";

function bandungCoordinate(value: string): string | null {
  const [lng, lat, extra] = value.split(",");
  if (extra !== undefined || !isWithinBandungBounds(Number(lat), Number(lng))) {
    return null;
  }
  return `${Number(lng)},${Number(lat)}`;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const sources = params.getAll("from");
  const destination = bandungCoordinate(params.get("to") ?? "");
  if (
    sources.length === 0 ||
    sources.length > PARKING_ROUTE_CANDIDATE_LIMIT + 1 ||
    !destination
  ) {
    return Response.json({ error: "Koordinat rute jalan kaki tidak valid." }, { status: 400 });
  }

  const validSources = sources.flatMap((value, index) => {
    const coordinate = bandungCoordinate(value);
    return coordinate ? [{ coordinate, index }] : [];
  });
  const distances: (number | null)[] = sources.map(() => null);
  if (validSources.length === 0) return Response.json({ distances });

  const coordinates = [...validSources.map(({ coordinate }) => coordinate), destination];
  const indices = validSources.map((_, index) => index).join(";");
  const url = new URL("https://routing.openstreetmap.de/routed-foot/table/v1/foot/");
  url.pathname += coordinates.join(";");
  url.search = new URLSearchParams({
    sources: indices,
    destinations: String(validSources.length),
    annotations: "distance",
  }).toString();

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(5000)]),
    });
    if (response.ok) {
      const data = (await response.json()) as { code?: string; distances?: unknown[][] };
      if (data.code === "Ok" && data.distances?.length === validSources.length) {
        data.distances.forEach((row, index) => {
          const distance = row?.[0];
          if (typeof distance === "number" && Number.isFinite(distance) && distance >= 0) {
            distances[validSources[index].index] = Math.round(distance);
          }
        });
        return Response.json({ distances });
      }
    }
  } catch {
    // The client can still show distance estimates when the routing service is unavailable.
  }

  return Response.json({ error: "Rute jalan kaki tidak tersedia." }, { status: 502 });
}
