"use client";

import { useCallback, useId } from "react";
import { spotSourceLabel } from "@/lib/parking-reports";
import {
  AlertTriangle,
  Car,
  Bike,
  Navigation,
  Layers,
  ThumbsUp,
  ThumbsDown,
  Footprints,
  Loader2,
  MapPin,
  Flag,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { ParkingSpotWithDistance } from "@/lib/geo";
import type { SignReportRecord } from "@/data/bandung-seed";
import {
  FACILITY_GROUP_LABEL,
  PLACE_KIND_SHORT,
  formatParkingSpotTariff,
  spotFacilityGroup,
  spotPlaceKind,
  type PlaceKind,
} from "@/lib/parking-reports";
import { computeReportTrust } from "@/lib/upload-validation";
import {
  formatHourlyTariff,
  formatRupiah,
  getOnStreetZoneTariff,
  TOWING_FEES_PERDA_12_2024,
  ZONE_METADATA,
  type VehicleType,
  type ZoneId,
} from "@/lib/regulations";
import { useOffStreetTariffSchedule } from "@/lib/use-off-street-tariff-schedule";

interface ParkingPanelProps {
  destinationName: string;
  /** false = belum ada tujuan; tampilkan petunjuk memilih tujuan. */
  hasDestination?: boolean;
  zoneId: ZoneId | null;
  vehicle: VehicleType;
  onVehicleChange: (v: VehicleType) => void;
  spots: ParkingSpotWithDistance[];
  selectedSpotId: string | null;
  onSelectSpot: (id: string) => void;
  onOpenRoute: (id: string) => void;
  onCloseRoute: () => void;
  metricsLoading: boolean;
  routeSlot: (triggerId: string) => React.ReactNode;
  routeSpotId: string | null;
  routeLoading: boolean;
  nearbyWarnings: string[];
  nearbyReports: SignReportRecord[];
  ratedReportIds: Record<string, "confirm" | "flag_troll">;
  onRateReport: (id: string, action: "confirm" | "flag_troll") => void;
  showZones: boolean;
  onToggleZones: () => void;
  onReportTariff?: (spotId: string) => void;
  footerSlot?: React.ReactNode;
  kindFilter: PlaceKind | "semua";
  onKindFilterChange: (kind: PlaceKind | "semua") => void;
}

const SIGN_LABEL: Record<string, string> = {
  p_coret: "Rambu P Coret",
  s_coret: "Rambu S Coret",
  rawan_derek: "Rawan Derek",
  jukir_liar: "Jukir Liar",
};

export function ParkingPanel({
  destinationName,
  hasDestination = true,
  zoneId,
  vehicle,
  onVehicleChange,
  spots,
  selectedSpotId,
  onSelectSpot,
  onOpenRoute,
  onCloseRoute,
  onReportTariff,
  footerSlot,
  kindFilter,
  onKindFilterChange,
  metricsLoading,
  routeSlot,
  routeSpotId,
  routeLoading,
  nearbyWarnings,
  nearbyReports,
  ratedReportIds,
  onRateReport,
  showZones,
  onToggleZones,
}: ParkingPanelProps) {
  const zoneInfo = zoneId ? ZONE_METADATA[zoneId] : null;
  const towFee = TOWING_FEES_PERDA_12_2024[vehicle].tow;
  const tariffSchedule = useOffStreetTariffSchedule();
  const offStreetRate = tariffSchedule.general[vehicle];
  const routeId = useId();
  const routeTriggerId = useId();
  const focusRoute = useCallback((element: HTMLDivElement | null) => {
    if (element?.getClientRects().length) element.focus();
  }, []);

  return (
    <div className="flex flex-col gap-3.5">
      {/* Nearest Legal Parking Spots */}
      {hasDestination && (
        <div className="flex items-center justify-between pt-0.5">
          <h2 className="text-sm font-semibold text-foreground">
            Parkir terdekat ({spots.length})
          </h2>
          <span
            className="flex items-center gap-1 text-xs text-muted-foreground"
            aria-live="polite"
          >
            {metricsLoading && <Loader2 aria-hidden="true" className="size-3 animate-spin" />}
            {metricsLoading
              ? "Menghitung rute jalan kaki…"
              : spots.length > 0 && (
                spots.some((spot) => !spot.estimatedWalk)
                  ? "Urut jarak jalan kaki"
                  : "Rute jalan kaki tidak tersedia"
              )}
          </span>
        </div>
      )}

      {/* Vehicle Switcher & Zone Layer Toggle */}
      <div className="flex items-center justify-between gap-2">
        <ToggleGroup
          value={[vehicle]}
          onValueChange={(vals) => {
            const next = vals[0];
            if (next) onVehicleChange(next as VehicleType);
          }}
          variant="outline"
          spacing={0}
          aria-label="Jenis kendaraan"
          className="min-w-0 flex-1"
        >
          <ToggleGroupItem value="motor" size="sm" className="flex-1">
            <Bike />
            Motor
          </ToggleGroupItem>
          <ToggleGroupItem value="mobil" size="sm" className="flex-1">
            <Car />
            Mobil
          </ToggleGroupItem>
        </ToggleGroup>
        <div className="flex h-9 shrink-0 items-center gap-2 border bg-background px-3 text-xs font-medium">
          <Layers className="size-4" aria-hidden />
          <span aria-hidden>Zona</span>
          <label className="-m-1.5 flex cursor-pointer items-center p-1.5">
            <Switch
              checked={showZones}
              onCheckedChange={() => onToggleZones()}
              aria-label="Tampilkan lapisan zona parkir di peta"
            />
          </label>
        </div>
      </div>

      {/* Compact No-Parking / No-Stop Warning */}
      {nearbyWarnings.length > 0 && (
        <Alert variant="destructive" className="py-2.5">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div className="flex flex-col gap-0.5">
            <AlertTitle className="text-xs font-semibold">
              Area rawan penertiban di sekitar tujuan (belum diverifikasi)
            </AlertTitle>
            <AlertDescription className="line-clamp-2 text-xs">
              {nearbyWarnings[0]} Periksa rambu di lokasi; risiko derek{" "}
              {formatRupiah(towFee)} bila melanggar.
            </AlertDescription>
          </div>
        </Alert>
      )}

      {hasDestination && (
        <ToggleGroup
          value={[kindFilter]}
          onValueChange={(vals) => {
            const next = vals[0];
            if (next) onKindFilterChange(next as PlaceKind | "semua");
          }}
          variant="outline"
          spacing={0}
          aria-label="Filter jenis tempat parkir"
          className="w-full"
        >
          <ToggleGroupItem value="semua" size="sm" className="flex-1">
            Semua
          </ToggleGroupItem>
          <ToggleGroupItem value="tepi_jalan" size="sm" className="flex-1">
            Tepi jalan
          </ToggleGroupItem>
          <ToggleGroupItem value="gedung" size="sm" className="flex-1">
            Gedung
          </ToggleGroupItem>
          <ToggleGroupItem value="pelataran" size="sm" className="flex-1">
            Pelataran
          </ToggleGroupItem>
        </ToggleGroup>
      )}

      {spots.length === 0 && !hasDestination ? null : spots.length === 0 ? (
        <Card className="gap-0 py-0">
          <CardContent className="p-4 text-center text-xs text-muted-foreground">
            {hasDestination
              ? "Belum ada kantong parkir terkurasi dalam radius 2,5 km dari titik ini."
              : "Ketik tujuan di kolom Ke atau klik titik di peta untuk melihat parkir terdekat."}
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-2.5">
          {spots.map((spot) => {
            const isSelected = spot.id === selectedSpotId;
            const isRouteOpen = spot.id === routeSpotId;
            const isOsm = spot.source === "osm" || spot.source === "community";
            const placeKind = spotPlaceKind(spot);
            const facilityGroup = spotFacilityGroup(spot);
            const rateText = formatParkingSpotTariff(spot, vehicle, tariffSchedule);
            const gmapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`;

            return (
              <Card
                key={spot.id}
                onClick={() => onSelectSpot(spot.id)}
                className={`cursor-pointer gap-0 py-0 transition-colors ${
                  isSelected
                    ? "border-primary bg-accent/35 ring-2 ring-primary/20"
                    : "hover:border-primary/40"
                }`}
              >
                <CardContent className="flex flex-col gap-2.5 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <MapPin
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-label={spotSourceLabel(spot.source)}
                        />
                        <span className="truncate text-sm font-semibold text-foreground">
                          {spot.name}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {spot.address}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        Sumber: {spotSourceLabel(spot.source)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <Badge variant="secondary" className="gap-1 font-medium">
                        <Footprints aria-hidden="true" className="size-3" />
                        {spot.walkingMinutes} mnt (
                        {spot.distanceMeters >= 1000
                          ? `${(spot.distanceMeters / 1000).toFixed(1)} km`
                          : `${spot.distanceMeters} m`}
                        )
                      </Badge>
                      {spot.estimatedWalk && (
                        <p className="text-xs text-muted-foreground">Estimasi</p>
                      )}
                    </div>
                  </div>
                  {spot.source === "dishub" && (
                    <div className="space-y-0.5 text-xs text-muted-foreground">
                      <p className="font-medium text-foreground">
                        Posisi parkir {spot.parkingPosition ?? "tidak tercantum"}
                      </p>
                      <p>{spot.notes}</p>
                    </div>
                  )}
                  {spot.detourFromMeters !== undefined && (
                    <p className="text-xs text-muted-foreground">
                      Jalan memutar: garis lurus hanya {spot.detourFromMeters}{" "}
                      m, tetapi jalur pejalan kaki di peta lebih panjang.
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="font-normal">
                        {PLACE_KIND_SHORT[placeKind]}
                      </Badge>
                      {facilityGroup && (
                        <Badge variant="secondary" className="font-normal">
                          {FACILITY_GROUP_LABEL[facilityGroup]}
                        </Badge>
                      )}
                      <span
                        className={`text-xs font-semibold ${spot.tariffKnown === false && !spot.isFree ? "text-muted-foreground" : "text-primary"}`}
                      >
                        {rateText}
                      </span>
                      {isOsm && spot.tariffKnown === false && !spot.isFree && (
                        <span className="text-xs text-muted-foreground">
                          belum terverifikasi
                        </span>
                      )}
                      {spot.vehicles?.length === 1 &&
                        spot.vehicles[0] === "motor" && (
                          <Badge variant="secondary" className="font-normal">
                            Khusus motor
                          </Badge>
                        )}
                      {isOsm && spot.access === "customers" && (
                        <Badge variant="secondary" className="font-normal">
                          Pelanggan
                        </Badge>
                      )}
                      {spot.hasValet && (
                        <Badge variant="secondary" className="font-normal">
                          Valet
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        id={isRouteOpen ? routeTriggerId : undefined}
                        type="button"
                        variant={isRouteOpen ? "secondary" : "outline"}
                        size="xs"
                        aria-expanded={isRouteOpen}
                        aria-controls={isRouteOpen ? routeId : undefined}
                        className="max-md:h-9 max-md:px-3.5"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isRouteOpen) onCloseRoute();
                          else onOpenRoute(spot.id);
                        }}
                      >
                        {isRouteOpen && routeLoading && (
                          <Loader2 className="size-3 animate-spin" />
                        )}
                        Lihat rute
                      </Button>
                      <Button
                        size="xs"
                        className="max-md:h-9 max-md:px-3.5"
                        render={
                          <a
                            href={gmapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                          />
                        }
                      >
                        <Navigation className="size-3.5" />
                        GMaps
                      </Button>
                      {onReportTariff && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          className="max-md:h-9 max-md:px-3"
                          onClick={(e) => {
                            e.stopPropagation();
                            onReportTariff(spot.id);
                          }}
                        >
                          <Flag className="size-3.5" />
                          Lapor tarif
                        </Button>
                      )}
                    </div>
                  </div>
                  {isRouteOpen && (
                    <div
                      id={routeId}
                      ref={focusRoute}
                      tabIndex={-1}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {routeSlot(routeTriggerId)}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Compact Zone & Tariff Summary (no nested cards, no clipped badge) */}
      <Card className="gap-0 py-0">
        <CardContent className="flex flex-col gap-2.5 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">
                {destinationName}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {zoneInfo
                  ? zoneInfo.legalBasis
                  : hasDestination
                    ? "Titik ini di luar batas Kota Bandung"
                    : "Ketik tujuan atau klik titik di peta"}
              </p>
            </div>
            {zoneInfo ? (
              <span
                style={{ backgroundColor: zoneInfo.color }}
                className="shrink-0 rounded-sm px-2 py-0.5 text-xs font-semibold text-white"
              >
                {zoneInfo.shortName}
              </span>
            ) : hasDestination ? (
              <Badge variant="outline" className="shrink-0">
                Luar Zona
              </Badge>
            ) : null}
          </div>

          {zoneInfo && (
            <>
              <Separator />
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">
                    Tepi Jalan (Perda 2/2025)
                  </span>
                  <span className="font-bold text-foreground">
                    {formatRupiah(getOnStreetZoneTariff(zoneInfo.id, vehicle))}
                    /jam
                  </span>
                </div>
                <div className="flex flex-col border-l pl-3">
                  <span className="text-xs text-muted-foreground">
                    Gedung/Mal ({tariffSchedule.label})
                  </span>
                  <span className="font-bold text-primary">
                    {formatHourlyTariff(offStreetRate)}
                  </span>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {spots.some((s) => spotPlaceKind(s) !== "tepi_jalan") && (
        <details className="group border bg-muted/25 text-xs">
          <summary className="flex min-h-9 cursor-pointer items-center px-3 py-2 font-semibold text-foreground">
            Hak Anda di gedung dan pelataran parkir
          </summary>
          <ul className="flex list-disc flex-col gap-1.5 px-3 pb-3 pl-7 text-muted-foreground">
            <li>
              Masa tenggang 3 menit: kendaraan yang hanya lewat atau tidak
              kebagian ruang tidak dikenai tarif.
            </li>
            <li>Setiap pengguna wajib diberi karcis sewa parkir.</li>
            <li>
              Tarif sudah termasuk pajak parkir dan jaminan keamanan kendaraan.
            </li>
            <li>
              Kendaraan hilang atau rusak karena kelalaian petugas menjadi
              tanggung jawab penyelenggara melalui asuransi.
            </li>
            <li>Karcis hilang dikenai denda Rp25.000 sampai Rp100.000.</li>
          </ul>
          <p className="border-t px-3 py-2 text-muted-foreground">
            Sumber: Perwal Kota Bandung 121/2022, Pasal 5, 6, 8, dan 16.
          </p>
        </details>
      )}

      {/* Community Geo-Tag Reports with Anti-Troll Rating */}
      {nearbyReports.length > 0 && (
        <div className="mt-2 flex flex-col gap-2.5 border-t pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              Laporan rambu warga ({nearbyReports.length})
            </h2>
            <span className="text-xs text-muted-foreground">
              Bantu validasi lapangan
            </span>
          </div>
          {nearbyReports.map((rep) => {
            const trust = computeReportTrust(
              rep.confirmationsCount,
              rep.removalsCount,
            );
            const userVote = ratedReportIds[rep.id];
            return (
              <Card key={rep.id} className="gap-0 bg-muted/25 py-0">
                <CardContent className="flex flex-col gap-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="destructive"
                          className="text-xs font-medium"
                        >
                          {SIGN_LABEL[rep.signType] ?? rep.signType}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="text-xs font-normal"
                        >
                          {rep.vehicleScope === "semua"
                            ? "Motor & Mobil"
                            : rep.vehicleScope === "motor"
                              ? "Khusus Motor"
                              : "Khusus Mobil"}
                        </Badge>
                      </div>
                      <p className="mt-1.5 truncate text-xs font-semibold">
                        {rep.streetName || "Titik Laporan Warga"}
                      </p>
                      {rep.notes && (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {rep.notes}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant={
                        trust.status === "verified" ? "default" : "secondary"
                      }
                      className="shrink-0 text-xs font-medium"
                    >
                      {{
                        verified: "Terpercaya",
                        needs_review: "Perlu ditinjau",
                        pending: "Perlu cek",
                      }[trust.status]}{" "}
                      ({trust.confidencePercent}%)
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-muted-foreground">
                      {rep.confirmationsCount} akurat, {rep.removalsCount} tidak
                      valid
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant={userVote === "confirm" ? "default" : "outline"}
                        disabled={Boolean(userVote)}
                        onClick={() => onRateReport(rep.id, "confirm")}
                        className="h-7 px-2.5 text-xs"
                      >
                        <ThumbsUp className="size-3" />
                        Akurat
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          userVote === "flag_troll" ? "destructive" : "outline"
                        }
                        disabled={Boolean(userVote)}
                        onClick={() => onRateReport(rep.id, "flag_troll")}
                        className="h-7 px-2.5 text-xs"
                      >
                        <ThumbsDown className="size-3" />
                        Hoax
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      {footerSlot}
    </div>
  );
}
