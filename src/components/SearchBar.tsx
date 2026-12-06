"use client";

import { useState } from "react";
import { Crosshair, Loader2, MapPin, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
  ariaLabel?: string;
  scope?: SearchScope;
  /** Aksi di puncak daftar saran, mis. "Gunakan lokasi saya (GPS)". */
  leadingAction?: { label: string; onSelect: () => void; busy?: boolean };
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

export function SearchBar({
  onSelectLocation,
  initialQuery = "",
  placeholder = "Tujuan, mis. Museum Geologi",
  ariaLabel = "Ke: cari tujuan di Bandung",
  scope = "bandung",
  leadingAction,
}: SearchBarProps) {
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const placeLabel = scope === "bandung" ? "di Bandung" : "di Jawa Barat";

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setLoading(true);
    setOpen(true);
    setSearchError(null);
    setSearched(false);

    // Nama yang dipilih dari rekomendasi (mis. "Jalan Braga / Braga CityWalk") tidak dikenali
    // geocoder, jadi cocokkan dulu ke daftar lokal, lalu gabungkan dengan hasil geocoder.
    const local = matchLocal(trimmed);
    const base = trimmed.split(/[/(]/)[0].trim() || trimmed;
    try {
      const params = new URLSearchParams({
        q: scope === "bandung" ? `${base}, Bandung` : base,
        format: "json",
        limit: "5",
        viewbox:
          scope === "bandung"
            ? "107.50,-6.80,107.76,-7.05"
            : `${JABAR.minLng},${JABAR.maxLat},${JABAR.maxLng},${JABAR.minLat}`,
        bounded: "1",
        countrycodes: "id",
      });
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?${params.toString()}`,
        { headers: { Accept: "application/json" } },
      );
      if (res.ok) {
        const data = (await res.json()) as Array<{
          display_name: string;
          lat: string;
          lon: string;
        }>;
        const remote = data
          .map((item) => ({
            name: item.display_name.split(",")[0] || trimmed,
            area: item.display_name.split(",").slice(1, 3).join(",").trim(),
            lat: Number(item.lat),
            lng: Number(item.lon),
          }))
          .filter((item) => inScope(scope, item.lat, item.lng));
        setResults(mergeResults(local, remote));
      } else {
        setResults(local);
        if (local.length === 0) {
          setSearchError(
            "Layanan pencarian sedang bermasalah. Coba lagi sebentar.",
          );
        }
      }
      setSearched(true);
    } catch {
      setResults(local);
      setSearched(true);
      setSearchError(
        local.length > 0
          ? "Tidak ada koneksi. Menampilkan tempat populer yang cocok."
          : "Tidak ada koneksi. Periksa jaringan Anda lalu coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  }

  const noResults =
    searched && query.trim() !== "" && results.length === 0 && !searchError;
  const showResults = searched && query.trim() !== "" && results.length > 0;
  const listToShow = showResults
    ? results
    : noResults || searchError
      ? []
      : POPULAR_LANDMARKS;

  function pick(item: SearchResult) {
    onSelectLocation(item);
    setQuery(item.name);
    setOpen(false);
  }

  return (
    <div className="relative w-full">
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearched(false);
              setSearchError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false);
            }}
            aria-expanded={open}
            aria-haspopup="listbox"
            autoComplete="off"
            placeholder={placeholder}
            className="pl-9 pr-3"
            aria-label={ariaLabel}
          />
        </div>
        <Button type="submit" size="sm" variant="outline" disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : "Cari"}
        </Button>
      </form>

      {open && (
        <div className="absolute left-0 right-0 top-11 z-30 max-h-64 overflow-y-auto rounded-lg border bg-popover p-1.5 shadow-lg">
          <div className="flex items-center justify-between px-2 py-1 text-xs font-medium text-muted-foreground">
            <span>
              {showResults
                ? "Hasil Pencarian"
                : noResults
                  ? "Tidak ditemukan"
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
          {leadingAction && (
            <button
              type="button"
              disabled={leadingAction.busy}
              onClick={() => {
                leadingAction.onSelect();
                setOpen(false);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium hover:bg-accent disabled:opacity-60"
            >
              {leadingAction.busy ? (
                <Loader2 className="size-4 shrink-0 animate-spin text-blue-600" />
              ) : (
                <Crosshair className="size-4 shrink-0 text-blue-600" />
              )}
              {leadingAction.label}
            </button>
          )}
          {(noResults || searchError) && (
            <p
              role="status"
              className="px-2.5 py-2 text-xs text-muted-foreground"
            >
              {searchError ??
                `Tidak ada hasil untuk "${query.trim()}" ${placeLabel}. Coba nama jalan atau landmark lain.`}
            </p>
          )}
          {listToShow.map((item) => (
            <button
              key={`${item.name}-${item.lat}-${item.lng}`}
              type="button"
              onClick={() => pick(item)}
              className="flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent"
            >
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
              <div className="min-w-0">
                <div className="truncate font-medium">{item.name}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {item.area}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
