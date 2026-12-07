"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Crosshair, Loader2, MapPin, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { POPULAR_LANDMARKS } from "@/data/bandung-seed";
import { haversineMeters, isWithinBandungBounds } from "@/lib/geo";

export interface SearchResult {
  name: string;
  area: string;
  lat: number;
  lng: number;
}

/** "bandung": tujuan harus di Bandung. "jabar": titik asal boleh dari mana saja di Jawa Barat. */
export type SearchScope = "bandung" | "jabar";

interface SearchBarProps {
  onSelectLocation: (loc: SearchResult) => void;
  /** Nilai awal kolom; ganti `key` dari induk untuk me-reset ke nilai baru. */
  initialQuery?: string;
  placeholder?: string;
  label: string;
  clearLabel: string;
  scope?: SearchScope;
  locationAction?: { onSelect: () => void; busy: boolean };
  /** Dipanggil saat pengguna menghapus teks dengan tombol X (mis. untuk mereset tujuan). */
  onClear?: () => void;
}

const MIN_CHARS = 2;
const DEBOUNCE_MS = 300;

interface RemoteState {
  q: string;
  items: SearchResult[];
  error: string | null;
}

const JABAR = { minLat: -7.9, maxLat: -5.9, minLng: 106.3, maxLng: 109.0 };

function inScope(scope: SearchScope, lat: number, lng: number): boolean {
  if (scope === "bandung") return isWithinBandungBounds(lat, lng);
  return (
    lat >= JABAR.minLat &&
    lat <= JABAR.maxLat &&
    lng >= JABAR.minLng &&
    lng <= JABAR.maxLng
  );
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cocokkan daftar tujuan populer lokal (semua kata kueri harus ada di nama/area). */
function matchLocal(query: string): SearchResult[] {
  const q = normalize(query);
  if (!q) return [];
  const tokens = q.split(" ");
  return POPULAR_LANDMARKS.filter((l) => {
    const name = normalize(l.name);
    const hay = `${name} ${normalize(l.area)}`;
    return (
      name.includes(q) ||
      q.includes(name) ||
      tokens.every((t) => hay.includes(t))
    );
  });
}

function mergeResults(
  local: SearchResult[],
  remote: SearchResult[],
): SearchResult[] {
  const out = [...local];
  for (const r of remote) {
    if (!out.some((o) => haversineMeters(o.lat, o.lng, r.lat, r.lng) < 80))
      out.push(r);
  }
  return out;
}

function bboxFor(scope: SearchScope): [number, number, number, number] {
  return scope === "bandung"
    ? [107.5, -7.05, 107.76, -6.8]
    : [JABAR.minLng, JABAR.minLat, JABAR.maxLng, JABAR.maxLat];
}

const REQUEST_TIMEOUT_MS = 6000;

/** Gabungkan sinyal batal dari pengguna dengan batas waktu agar pencarian tidak menggantung. */
function withTimeout(signal: AbortSignal): AbortSignal {
  return AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]);
}

/** Saran langsung memakai Photon (berbasis OSM, dibuat untuk autocomplete). */
async function fetchPhoton(
  q: string,
  scope: SearchScope,
  signal: AbortSignal,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    // bbox sudah membatasi ke Bandung; akhiran "Bandung" malah membuat kecocokan terlalu ketat.
    q,
    limit: "6",
    bbox: bboxFor(scope).join(","),
  });
  const res = await fetch(`https://photon.komoot.io/api/?${params}`, {
    signal: withTimeout(signal),
  });
  if (!res.ok) throw new Error(`photon ${res.status}`);
  const data = (await res.json()) as {
    features: Array<{
      geometry: { coordinates: [number, number] };
      properties: Record<string, string | undefined>;
    }>;
  };
  return data.features
    .map((f) => {
      const p = f.properties;
      const street = [p.street, p.housenumber].filter(Boolean).join(" ");
      const name = p.name || street || p.district || p.city || q;
      const area = [p.name ? street : "", p.district, p.city]
        .filter(Boolean)
        .join(", ");
      return {
        name,
        area,
        lat: f.geometry.coordinates[1],
        lng: f.geometry.coordinates[0],
      };
    })
    .filter((r) => inScope(scope, r.lat, r.lng));
}

/** Cadangan saat Enter ditekan (permintaan eksplisit pengguna, sesuai kebijakan Nominatim). */
async function fetchNominatim(
  q: string,
  scope: SearchScope,
  signal: AbortSignal,
): Promise<SearchResult[]> {
  const [minLng, minLat, maxLng, maxLat] = bboxFor(scope);
  const params = new URLSearchParams({
    q: scope === "bandung" ? `${q}, Bandung` : q,
    format: "json",
    limit: "5",
    viewbox: `${minLng},${maxLat},${maxLng},${minLat}`,
    bounded: "1",
    countrycodes: "id",
  });
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?${params}`,
    { headers: { Accept: "application/json" }, signal: withTimeout(signal) },
  );
  if (!res.ok) throw new Error(`nominatim ${res.status}`);
  const data = (await res.json()) as Array<{
    display_name: string;
    lat: string;
    lon: string;
  }>;
  return data
    .map((item) => ({
      name: item.display_name.split(",")[0] || q,
      area: item.display_name.split(",").slice(1, 3).join(",").trim(),
      lat: Number(item.lat),
      lng: Number(item.lon),
    }))
    .filter((r) => inScope(scope, r.lat, r.lng));
}

export function SearchBar({
  onSelectLocation,
  initialQuery = "",
  placeholder = "Tujuan, mis. Gedung Sate",
  label,
  clearLabel,
  scope = "bandung",
  locationAction,
  onClear,
}: SearchBarProps) {
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [remote, setRemote] = useState<RemoteState | null>(null);
  const [active, setActive] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abort = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const listId = useId();

  const placeLabel = scope === "bandung" ? "di Bandung" : "di Jawa Barat";
  const trimmed = query.trim();
  const isSearching = trimmed.length >= MIN_CHARS;
  const local = useMemo(() => matchLocal(trimmed), [trimmed]);
  const remoteNow = remote && remote.q === trimmed ? remote : null;
  const results = useMemo(
    () => (isSearching ? mergeResults(local, remoteNow?.items ?? []) : []),
    [isSearching, local, remoteNow],
  );
  const listToShow = isSearching ? results : POPULAR_LANDMARKS;
  const noResults =
    isSearching && !loading && remoteNow !== null && results.length === 0;
  const searchError =
    isSearching && results.length === 0 ? (remoteNow?.error ?? null) : null;

  function cancelPending() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    abort.current?.abort();
    abort.current = null;
  }

  function pick(item: SearchResult) {
    cancelPending();
    setLoading(false);
    onSelectLocation(item);
    setQuery(item.name);
    setActive(-1);
    setOpen(false);
  }

  async function runSearch(q: string, pickFirst: boolean) {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setLoading(true);
    // Nama dari rekomendasi (mis. "Jalan Braga / Braga CityWalk") tidak dikenali geocoder.
    const base = q.split(/[/(]/)[0].trim() || q;
    let items: SearchResult[] = [];
    let error: string | null = null;
    try {
      items = await fetchPhoton(base, scope, ctl.signal);
      if (pickFirst && items.length === 0 && matchLocal(q).length === 0) {
        items = await fetchNominatim(base, scope, ctl.signal);
      }
    } catch {
      if (ctl.signal.aborted) return;
      try {
        items = await fetchNominatim(base, scope, ctl.signal);
      } catch {
        if (ctl.signal.aborted) return;
        error =
          matchLocal(q).length > 0
            ? "Tidak ada koneksi. Menampilkan tempat populer yang cocok."
            : "Tidak ada koneksi. Periksa jaringan Anda lalu coba lagi.";
      }
    }
    if (ctl.signal.aborted) return;
    setRemote({ q, items, error });
    setLoading(false);
    if (pickFirst) {
      const first = mergeResults(matchLocal(q), items)[0];
      if (first) pick(first);
    }
  }

  function handleChange(value: string) {
    setQuery(value);
    setActive(-1);
    setOpen(true);
    cancelPending();
    const t = value.trim();
    if (t.length < MIN_CHARS) {
      setLoading(false);
      return;
    }
    setLoading(true);
    timer.current = setTimeout(() => void runSearch(t, false), DEBOUNCE_MS);
  }

  function handleClear() {
    cancelPending();
    setLoading(false);
    setQuery("");
    setRemote(null);
    setActive(-1);
    onClear?.();
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      const n = listToShow.length;
      if (n === 0) return;
      const index = active < n ? active : -1;
      const next =
        e.key === "ArrowDown" ? (index + 1) % n : index <= 0 ? n - 1 : index - 1;
      setActive(next);
      requestAnimationFrame(() => {
        document.getElementById(`${listId}-${next}`)?.scrollIntoView({
          block: "nearest",
        });
      });
    } else if (e.key === "Enter") {
      e.preventDefault();
      const chosen = active >= 0 ? listToShow[active] : undefined;
      if (chosen) pick(chosen);
      else if (isSearching && results.length > 0) pick(results[0]);
      else if (isSearching) {
        cancelPending();
        setOpen(true);
        void runSearch(trimmed, true);
      }
    }
  }

  return (
    <div
      className="relative w-full"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div className="flex min-h-14 items-center gap-1 pr-1.5">
        <div className="min-w-0 flex-1">
          <label
            htmlFor={inputId}
            className="block cursor-text pt-1 text-xs font-semibold leading-4 text-foreground"
          >
            {label}
          </label>
          <Input
            id={inputId}
            ref={inputRef}
            role="combobox"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={
              open && active >= 0 && active < listToShow.length
                ? `${listId}-${active}`
                : undefined
            }
            enterKeyHint="search"
            autoComplete="off"
            placeholder={placeholder}
            className="h-8 rounded-sm border-0 p-0 font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          />
        </div>
        {loading && (
          <Loader2
            aria-hidden="true"
            className="size-4 shrink-0 animate-spin text-muted-foreground"
          />
        )}
        {query !== "" && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={clearLabel}
            className="flex min-h-11 min-w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
        {locationAction && (
          <button
            type="button"
            disabled={locationAction.busy}
            onClick={() => {
              cancelPending();
              setLoading(false);
              setOpen(false);
              locationAction.onSelect();
            }}
            aria-label={
              locationAction.busy ? "Mencari lokasi GPS" : "GPS: gunakan lokasi saya"
            }
            className="flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-primary/8 px-2.5 text-xs font-semibold text-primary-hover hover:bg-primary/12 disabled:cursor-wait disabled:opacity-60"
          >
            {locationAction.busy ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Crosshair aria-hidden="true" className="size-4" />
            )}
            GPS
          </button>
        )}
      </div>

      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-[min(16rem,36dvh)] overflow-y-auto overscroll-contain rounded-xl border bg-popover p-1.5 shadow-lg">
          <div className="flex items-center justify-between px-2 py-1 text-xs font-medium text-muted-foreground">
            <span>
              {isSearching
                ? noResults
                  ? "Tidak ditemukan"
                  : "Hasil Pencarian"
                : "Tempat Populer Bandung"}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="-my-1 cursor-pointer px-2 py-2 text-xs underline"
            >
              Tutup
            </button>
          </div>
          <p role="status" className="sr-only">
            {loading
              ? "Mencari…"
              : isSearching
                ? `${results.length} hasil ditemukan`
                : ""}
          </p>
          {(noResults || searchError) && (
            <p className="px-2.5 py-2 text-xs text-muted-foreground">
              {searchError ??
                `Tidak ada hasil untuk "${trimmed}" ${placeLabel}. Coba nama jalan atau landmark lain.`}
            </p>
          )}
          <div id={listId} role="listbox" aria-label="Saran lokasi">
            {listToShow.map((item, i) => (
              <div
                key={`${item.name}-${item.lat}-${item.lng}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(item)}
                onMouseEnter={() => setActive(i)}
                className={`flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm ${
                  i === active ? "bg-accent" : "hover:bg-accent"
                }`}
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="min-w-0">
                  <div className="truncate font-medium">{item.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {item.area}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
