"use client";

import { MapPin, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/SearchBar";

interface TripPlannerProps {
  showOrigin: boolean;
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

export function TripPlanner({
  showOrigin,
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
    <div className="flex flex-col">
      <div className="relative rounded-xl border bg-card">
        {showOrigin && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-7 left-[19px] top-7 border-l border-dashed border-input"
            />
            <div className="relative grid grid-cols-[2.375rem_minmax(0,1fr)] items-center">
              <span
                aria-hidden="true"
                className="z-10 mx-auto flex size-5 items-center justify-center rounded-full bg-card"
              >
                <span className="flex size-3.5 items-center justify-center rounded-full border-2 border-primary">
                  <span className="size-1.5 rounded-full bg-primary" />
                </span>
              </span>
              {originLabel ? (
                <div className="flex min-h-14 min-w-0 items-center gap-1.5 pr-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold leading-4">Dari</div>
                    <p
                      className="truncate pt-0.5 text-base font-medium md:text-sm"
                      title={originLabel}
                    >
                      {originLabel}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={onClearOrigin}
                    aria-label="Hapus lokasi asal"
                    className="min-h-11 min-w-9 shrink-0 rounded-lg text-muted-foreground"
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              ) : (
                <SearchBar
                  scope="jabar"
                  label="Dari"
                  placeholder="Cari lokasi asal"
                  clearLabel="Hapus pencarian asal"
                  onSelectLocation={onSelectOrigin}
                  locationAction={{ onSelect: onLocate, busy: locating }}
                />
              )}
            </div>
          </>
        )}
        <div className="relative grid grid-cols-[2.375rem_minmax(0,1fr)] items-center">
          <span
            aria-hidden="true"
            className="mx-auto flex size-5 items-center justify-center bg-card text-foreground"
          >
            <MapPin className="size-4.5" strokeWidth={2.25} />
          </span>
          <div className={showOrigin ? "min-w-0 border-t" : "min-w-0"}>
            <SearchBar
              key={destinationKey}
              initialQuery={destinationName}
              label={showOrigin ? "Ke" : "Cari tujuan"}
              clearLabel="Hapus tujuan"
              onClear={onClearDestination}
              onSelectLocation={onSelectDestination}
            />
          </div>
        </div>
      </div>
      {!showOrigin && !destinationName && !originLabel && (
        <p className="mt-1.5 px-2 text-xs text-muted-foreground">
          Lokasi Anda dipakai sebagai titik awal rute jika diizinkan.
        </p>
      )}
      {showOrigin && geoError && (
        <p role="alert" className="mt-1.5 px-2 text-xs text-destructive">
          {geoError}
        </p>
      )}
      {showOrigin && originLabel && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onReset}
          className="mt-0.5 min-h-9 self-end rounded-lg text-muted-foreground"
        >
          <RotateCcw className="size-3.5" />
          Reset asal dan tujuan
        </Button>
      )}
    </div>
  );
}
