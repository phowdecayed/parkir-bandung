"use client";

import { Car, Footprints, Loader2, LocateFixed, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ActiveMapRoute } from "@/components/ParkingMap";
import type { VehicleType } from "@/lib/regulations";

export type LegStatus = "idle" | "loading" | "ready" | "error";

export interface LegState {
  status: LegStatus;
  route: ActiveMapRoute | null;
}

export function formatRouteDistance(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${meters} m`;
}

export function formatLeg(route: ActiveMapRoute): string {
  return `${route.approximate ? "±" : ""}${route.durationMinutes} mnt · ${formatRouteDistance(route.distanceMeters)}`;
}

interface RouteSummaryProps {
  spotName: string;
  destinationName: string;
  originLabel: string | null;
  vehicle: VehicleType;
  locating: boolean;
  drive: LegState;
  walk: LegState;
  onLocate: () => void;
  onClose: () => void;
  triggerId: string;
}

function LegResult({
  leg,
  icon,
  errorText,
}: {
  leg: LegState;
  icon: React.ReactNode;
  errorText: string;
}) {
  if (leg.status === "loading") {
    return (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" />
        Menghitung…
      </span>
    );
  }
  if (leg.status === "error" || !leg.route) {
    return <span className="text-sm text-destructive">{errorText}</span>;
  }
  return (
    <span className="flex flex-col gap-0.5">
      <span className="flex flex-wrap items-center gap-x-1.5 text-sm">
        {icon}
        <span className="font-semibold text-foreground">
          {formatLeg(leg.route)}
        </span>
      </span>
      {leg.route.approximate && (
        <span className="text-xs text-muted-foreground">
          Perkiraan garis lurus: server rute tidak tersedia.
        </span>
      )}
    </span>
  );
}

export function RouteSummary({
  spotName,
  destinationName,
  originLabel,
  vehicle,
  locating,
  drive,
  walk,
  onLocate,
  onClose,
  triggerId,
}: RouteSummaryProps) {
  const hasOrigin = originLabel !== null;
  const vehicleLabel = vehicle === "motor" ? "Motor" : "Mobil";
  const totalMinutes =
    walk.route && hasOrigin && drive.route
      ? walk.route.durationMinutes + drive.route.durationMinutes
      : null;

  return (
    <div
      role="region"
      aria-label="Rute ke tujuan"
      aria-live="polite"
      className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-background p-3 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted-foreground">
            Rute ke tujuan
          </p>
          {totalMinutes !== null && (
            <p className="text-base font-bold text-primary">
              Total ± {totalMinutes} menit
            </p>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => {
            document.getElementById(triggerId)?.focus();
            onClose();
          }}
          aria-label="Tutup rute"
          className="-mr-1 -mt-1 shrink-0"
        >
          <X className="size-4" />
        </Button>
      </div>

      <ol className="flex flex-col">
        {/* Langkah 1: lokasi pengguna -> parkir (berkendara) */}
        <li className="grid grid-cols-[1rem_1fr] gap-x-3">
          <span className="flex flex-col items-center">
            <span className="mt-1 size-3 shrink-0 rounded-full bg-blue-600 ring-2 ring-background" />
            <span className="my-1 w-0.5 flex-1 bg-border" />
          </span>
          <div className="flex min-w-0 flex-col gap-1 pb-3">
            <p className="text-xs font-semibold text-muted-foreground">
              1 · Berkendara dengan {vehicleLabel}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">
                {originLabel ?? "Lokasi asal"}
              </span>{" "}
              → {spotName}
            </p>
            {hasOrigin ? (
              <LegResult
                leg={drive}
                icon={<Car className="size-4 text-blue-600" />}
                errorText="Rute berkendara gagal dimuat."
              />
            ) : (
              <div className="flex flex-col items-start gap-1.5">
                <span className="text-xs text-muted-foreground">
                  Isi kolom Dari atau pakai GPS untuk melihat rute berkendara ke
                  parkir ini.
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={onLocate}
                  disabled={locating}
                >
                  {locating ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <LocateFixed className="size-3" />
                  )}
                  {locating ? "Mencari lokasi…" : "Gunakan lokasi saya"}
                </Button>
              </div>
            )}
          </div>
        </li>

        {/* Langkah 2: parkir -> tujuan (jalan kaki) */}
        <li className="grid grid-cols-[1rem_1fr] gap-x-3">
          <span className="flex flex-col items-center">
            <span className="mt-1 size-3 shrink-0 rounded-full bg-emerald-600 ring-2 ring-background" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-xs font-semibold text-muted-foreground">
              2 · Jalan kaki dari parkir
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {spotName} →{" "}
              <span className="font-semibold text-foreground">
                {destinationName}
              </span>
            </p>
            <LegResult
              leg={walk}
              icon={<Footprints className="size-4 text-emerald-600" />}
              errorText="Rute jalan kaki gagal dimuat."
            />
          </div>
        </li>
      </ol>
    </div>
  );
}
