"use client";

import { RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/SearchBar";

interface TripPlannerProps {
  destinationName: string;
  destinationKey: string;
  /** Label titik asal bila sudah dipilih (GPS atau hasil pencarian), selain itu null. */
  originLabel: string | null;
  locating: boolean;
  geoError: string | null;
  onLocate: () => void;
  onClearOrigin: () => void;
  onClearDestination: () => void;
  /** Hapus asal dan tujuan sekaligus. */
  onReset: () => void;
  onSelectOrigin: (loc: { name: string; lat: number; lng: number }) => void;
  onSelectDestination: (loc: {
    name: string;
    lat: number;
    lng: number;
  }) => void;
}

/** Dua baris berlabel: Dari (asal: GPS atau pilih lokasi) dan Ke (tujuan akhir). */
export function TripPlanner({
  destinationName,
  destinationKey,
  originLabel,
  locating,
  geoError,
  onLocate,
  onClearOrigin,
  onClearDestination,
  onReset,
  onSelectOrigin,
  onSelectDestination,
}: TripPlannerProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <span className="mt-2.5 flex w-14 shrink-0 items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <span className="size-2.5 rounded-full bg-blue-600 ring-2 ring-background" />
          Dari
        </span>
        {originLabel ? (
          <div className="flex h-9 min-w-0 flex-1 items-center justify-between gap-2 border bg-background pl-3 pr-1 text-sm">
            <span className="truncate font-medium">{originLabel}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={onClearOrigin}
              aria-label="Hapus lokasi asal"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <SearchBar
              scope="jabar"
              placeholder="Lokasi asal atau GPS"
              ariaLabel="Dari: cari lokasi asal"
              onSelectLocation={onSelectOrigin}
              leadingAction={{
                label: locating
                  ? "Mencari lokasi…"
                  : "Gunakan lokasi saya (GPS)",
                onSelect: onLocate,
                busy: locating,
              }}
            />
          </div>
        )}
      </div>
      {geoError && (
        <p role="alert" className="pl-16 text-xs text-destructive">
          {geoError}
        </p>
      )}
      <div className="flex items-start gap-2">
        <span className="mt-2.5 flex w-14 shrink-0 items-center gap-1.5 text-xs font-semibold text-muted-foreground">
          <span className="size-2.5 rounded-full bg-foreground ring-2 ring-background" />
          Ke
        </span>
        <div className="min-w-0 flex-1">
          <SearchBar
            key={destinationKey}
            initialQuery={destinationName}
            onClear={onClearDestination}
            onSelectLocation={onSelectDestination}
          />
        </div>
      </div>
      {(originLabel || destinationName) && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onReset}
          className="self-end"
        >
          <RotateCcw className="size-3.5" />
          Reset asal dan tujuan
        </Button>
      )}
    </div>
  );
}
