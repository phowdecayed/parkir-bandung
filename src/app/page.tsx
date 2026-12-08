"use client";

import { ALL_PARKING_SPOTS } from "@/data/osm-spots";
import { DISHUB_STREET_PARKING_SPOTS } from "@/data/dishub-spots";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { MobileParkingSheet } from "@/components/MobileParkingSheet";
import { ParkingMap, type ActiveMapRoute } from "@/components/ParkingMap";
import { ParkingPanel } from "@/components/ParkingPanel";
import { TripPlanner } from "@/components/TripPlanner";
import {
  RouteSummary,
  formatLeg,
  type LegState,
} from "@/components/RouteSummary";
import { ReportSignDialog } from "@/components/ReportSignDialog";
import {
  ReportChooserDialog,
  ReportLauncherButton,
} from "@/components/ReportLauncher";
import { ReportParkingDialog } from "@/components/ReportParkingDialog";
import { ParkingReportFeed } from "@/components/ParkingReportFeed";
import { ContributeFooter } from "@/components/ContributeFooter";
import {
  communitySpotFromReport,
  spotPlaceKind,
  type PlaceKind,
} from "@/lib/parking-reports";
import { useParkingReports } from "@/lib/parking-reports-store";
import {
  BANDUNG_RESTRICTED_CORRIDORS,
  BANDUNG_ZONES,
  INITIAL_COMMUNITY_REPORTS,
  type SignReportRecord,
} from "@/data/bandung-seed";
import {
  detectZoneAtPoint,
  findNearestParkingSpots,
  haversineMeters,
  PARKING_ROUTE_CANDIDATE_LIMIT,
  rankParkingByWalkingDistance,
} from "@/lib/geo";
import type { VehicleType } from "@/lib/regulations";
import { computeReportTrust } from "@/lib/upload-validation";

const PARKING_RESULT_LIMIT = 6;

interface RouteApiData {
  source?: "osrm" | "fallback";
  distanceMeters: number;
  durationMinutes: number;
  geometry: { type: "LineString"; coordinates: [number, number][] };
}
interface LegResult {
  key: string;
  route: ActiveMapRoute | null;
}

interface Destination {
  name: string;
  lat: number;
  lng: number;
}

async function fetchLeg(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  profile: "foot" | "driving",
): Promise<RouteApiData | null> {
  const params = new URLSearchParams({
    fromLat: String(from.lat),
    fromLng: String(from.lng),
    toLat: String(to.lat),
    toLng: String(to.lng),
    profile,
  });
  try {
    const res = await fetch(`/api/route?${params.toString()}`);
    return res.ok ? ((await res.json()) as RouteApiData) : null;
  } catch {
    return null;
  }
}

function legStatus(
  key: string | null,
  result: LegResult | null,
): LegState["status"] {
  if (!key) return "idle";
  if (result?.key !== key) return "loading";
  return result.route ? "ready" : "error";
}

export default function HomePage() {
  // Belum ada tujuan di awal: peta menampilkan seluruh kota dan pengguna memilih sendiri.
  const [destination, setDestination] = useState<Destination | null>(null);
  const [vehicle, setVehicle] = useState<VehicleType>("mobil");
  const [parkingSelection, setParkingSelection] = useState<{
    id: string;
    showRoute: boolean;
  } | null>(null);
  const preferredSpotId = parkingSelection?.id ?? null;
  // Titik awal pengguna (opsional) dipisah dari tujuan. Hasil tiap kaki rute disimpan
  // bersama kunci permintaannya; status loading/error diturunkan dengan membandingkan
  // kunci, tanpa setState sinkron di dalam effect.
  const [origin, setOrigin] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const locationRequestId = useRef(0);
  const [walkResult, setWalkResult] = useState<LegResult | null>(null);
  const [driveResult, setDriveResult] = useState<LegResult | null>(null);
  const [walkingDistances, setWalkingDistances] = useState<{
    query: string;
    distances: (number | null)[];
  } | null>(null);
  const [showZones, setShowZones] = useState(false);
  const [desktopPanelExpanded, setDesktopPanelExpanded] = useState(true);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [editingMobileTrip, setEditingMobileTrip] = useState(false);
  const mobileMapAreaRef = useRef<HTMLDivElement>(null);
  const [reports, setReports] = useState<SignReportRecord[]>(
    INITIAL_COMMUNITY_REPORTS,
  );
  const [ratedReportIds, setRatedReportIds] = useState<
    Record<string, "confirm" | "flag_troll">
  >({});

  function handleRateReport(id: string, action: "confirm" | "flag_troll") {
    if (ratedReportIds[id]) return;
    setRatedReportIds((prev) => ({ ...prev, [id]: action }));

    setReports((prev) =>
      prev.map((rep) => {
        if (rep.id !== id) return rep;
        const nextConfirm =
          rep.confirmationsCount + (action === "confirm" ? 1 : 0);
        const nextRemoval =
          rep.removalsCount + (action === "flag_troll" ? 1 : 0);
        const trust = computeReportTrust(nextConfirm, nextRemoval);
        return {
          ...rep,
          confirmationsCount: nextConfirm,
          removalsCount: nextRemoval,
          status: trust.status,
        };
      }),
    );

    fetch("/api/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    }).catch(() => {
      // Keep optimistic state if offline
    });
  }

  function handleClearDestination() {
    setDestination(null);
    setParkingSelection(null);
  }

  function handleSelectDestination(next: Destination) {
    setDestination(next);
    setParkingSelection(null);
    setMobileExpanded(true);
    setEditingMobileTrip(false);
  }

  function cancelLocationRequest() {
    locationRequestId.current += 1;
    setLocating(false);
    setGeoError(null);
  }

  function handleSelectOrigin(next: Destination) {
    cancelLocationRequest();
    setOrigin({ lat: next.lat, lng: next.lng, label: next.name });
    setEditingMobileTrip(false);
  }

  function handleClearOrigin() {
    cancelLocationRequest();
    setOrigin(null);
  }

  function handleReset() {
    handleClearDestination();
    handleClearOrigin();
    setKindFilter("semua");
  }

  const handleLocate = useCallback(() => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError("Browser tidak mendukung geolokasi.");
      return;
    }
    const requestId = ++locationRequestId.current;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (requestId !== locationRequestId.current) return;
        setLocating(false);
        setOrigin({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: "Lokasi saya (GPS)",
        });
        setEditingMobileTrip(false);
      },
      (err) => {
        if (requestId !== locationRequestId.current) return;
        setLocating(false);
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Aktifkan lewat pengaturan browser."
            : "Lokasi tidak tersedia. Coba lagi atau periksa GPS.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

  useEffect(() => {
    // Jadwalkan satu permintaan setelah halaman siap, termasuk saat Strict Mode
    // menjalankan ulang setup dan cleanup awal.
    const timer = window.setTimeout(handleLocate, 0);
    return () => {
      window.clearTimeout(timer);
      locationRequestId.current += 1;
    };
  }, [handleLocate]);

  useEffect(() => {
    fetch("/api/reports")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { reports?: SignReportRecord[] } | null) => {
        if (data?.reports && data.reports.length > 0) {
          setReports(data.reports);
        }
      })
      .catch(() => {
        // Keep initial seed reports on network failure
      });
  }, []);

  const detectedZone = useMemo(
    () =>
      destination
        ? detectZoneAtPoint(destination.lat, destination.lng, BANDUNG_ZONES)
        : null,
    [destination],
  );

  const parkingReports = useParkingReports();
  const allSpots = useMemo(() => {
    const community = parkingReports
      .map(communitySpotFromReport)
      .filter((x): x is NonNullable<typeof x> => x !== null);
    return [...community, ...DISHUB_STREET_PARKING_SPOTS, ...ALL_PARKING_SPOTS];
  }, [parkingReports]);
  const [reportDialog, setReportDialog] = useState<{
    open: boolean;
    spotId: string | null;
  }>({
    open: false,
    spotId: null,
  });
  const [chooserOpen, setChooserOpen] = useState(false);
  const [signReport, setSignReport] = useState({ open: false, session: 0 });
  const [placeSession, setPlaceSession] = useState(0);
  const reportSpot = allSpots.find((s) => s.id === reportDialog.spotId) ?? null;

  const [kindFilter, setKindFilter] = useState<PlaceKind | "semua">("semua");
  const spotsForVehicle = useMemo(
    () =>
      allSpots.filter(
        (s) =>
          (!s.vehicles || s.vehicles.includes(vehicle)) &&
          (kindFilter === "semua" || spotPlaceKind(s) === kindFilter),
      ),
    [allSpots, vehicle, kindFilter],
  );

  const nearbyCandidates = useMemo(
    () =>
      destination
        ? findNearestParkingSpots(
            destination.lat,
            destination.lng,
            spotsForVehicle,
            2500,
            PARKING_ROUTE_CANDIDATE_LIMIT,
          )
        : [],
    [destination, spotsForVehicle],
  );

  const parkingCandidates = useMemo(() => {
    if (
      !destination ||
      !preferredSpotId ||
      nearbyCandidates.some((spot) => spot.id === preferredSpotId)
    ) {
      return nearbyCandidates;
    }

    const picked = spotsForVehicle.find((spot) => spot.id === preferredSpotId);
    if (!picked) return nearbyCandidates;

    return [
      ...nearbyCandidates,
      ...findNearestParkingSpots(destination.lat, destination.lng, [picked], Infinity, 1),
    ];
  }, [destination, nearbyCandidates, preferredSpotId, spotsForVehicle]);

  const walkingQuery = useMemo(() => {
    if (!destination || parkingCandidates.length === 0) return "";
    const params = new URLSearchParams({ to: `${destination.lng},${destination.lat}` });
    for (const spot of parkingCandidates) {
      params.append("from", `${spot.lng},${spot.lat}`);
    }
    return params.toString();
  }, [destination, parkingCandidates]);

  useEffect(() => {
    if (!walkingQuery) return;
    const controller = new AbortController();

    async function loadWalkingDistances() {
      let distances: (number | null)[] = [];
      try {
        const response = await fetch(`/api/route/walking-distances?${walkingQuery}`, {
          signal: controller.signal,
        });
        if (response.ok) {
          const data: { distances: (number | null)[] } = await response.json();
          distances = data.distances;
        }
      } catch {
        // Distance estimates are shown when the matrix request fails.
      }
      if (!controller.signal.aborted) {
        setWalkingDistances({ query: walkingQuery, distances });
      }
    }

    void loadWalkingDistances();
    return () => controller.abort();
  }, [walkingQuery]);

  const destKey = destination
    ? `${destination.lat},${destination.lng}`
    : "none";
  const currentDistances =
    walkingDistances?.query === walkingQuery ? walkingDistances.distances : null;
  const metricsLoading = Boolean(walkingQuery) && currentDistances === null;
  const rankedSpots = useMemo(
    () => rankParkingByWalkingDistance(parkingCandidates, currentDistances ?? []),
    [parkingCandidates, currentDistances],
  );
  const pickedSpot = rankedSpots.find((spot) => spot.id === preferredSpotId);
  const displaySpots = useMemo(() => {
    const spots = rankedSpots.slice(0, PARKING_RESULT_LIMIT);
    if (pickedSpot && !spots.includes(pickedSpot)) {
      spots[PARKING_RESULT_LIMIT - 1] = pickedSpot;
    }
    return spots;
  }, [rankedSpots, pickedSpot]);
  const selectedSpotId = pickedSpot?.id ?? null;
  const routeSpot = parkingSelection?.showRoute ? pickedSpot : undefined;
  const routeSpotId = routeSpot?.id ?? null;
  const mobilePlannerVisible = !routeSpot || !origin || editingMobileTrip;
  const originKey = origin ? `${origin.lat},${origin.lng}` : null;
  const walkKey = routeSpotId ? `${destKey}|${routeSpotId}|foot` : null;
  const driveKey =
    routeSpotId && originKey
      ? `${originKey}|${routeSpotId}|driving`
      : null;

  const walkStatus = legStatus(walkKey, walkResult);
  const driveStatus = legStatus(driveKey, driveResult);
  const walk: LegState = {
    status: walkStatus,
    route: walkStatus === "ready" ? (walkResult?.route ?? null) : null,
  };
  const drive: LegState = {
    status: driveStatus,
    route: driveStatus === "ready" ? (driveResult?.route ?? null) : null,
  };
  const routeLoading = walkStatus === "loading" || driveStatus === "loading";

  // Garis di peta baru digambar setelah semua kaki yang diminta selesai dimuat,
  // supaya kamera hanya fit satu kali.
  const routeLegs = useMemo(
    () =>
      routeLoading
        ? []
        : ([walk.route, drive.route].filter(Boolean) as ActiveMapRoute[]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routeLoading, walkResult, driveResult, walkKey, driveKey],
  );

  function selectParking(id: string) {
    setParkingSelection((current) =>
      current?.id === id ? current : { id, showRoute: false },
    );
  }

  function openParkingRoute(id: string) {
    setParkingSelection({ id, showRoute: true });
    setEditingMobileTrip(false);
  }

  function closeParkingRoute() {
    setParkingSelection((current) => current && { ...current, showRoute: false });
  }

  const routeSlot = (triggerId: string) =>
    routeSpot && (
      <RouteSummary
        spotName={routeSpot.name}
        destinationName={destination?.name ?? "tujuan"}
        originLabel={origin?.label ?? null}
        vehicle={vehicle}
        locating={locating}
        drive={drive}
        walk={walk}
        onLocate={handleLocate}
        onClose={closeParkingRoute}
        triggerId={triggerId}
      />
    );

  const routePanelProps = {
    kindFilter,
    onKindFilterChange: (kind: PlaceKind | "semua") => {
      setKindFilter(kind);
      setParkingSelection(null);
    },
    onVehicleChange: (nextVehicle: VehicleType) => {
      setVehicle(nextVehicle);
      setParkingSelection(null);
    },
    onSelectSpot: selectParking,
    onOpenRoute: openParkingRoute,
    onCloseRoute: closeParkingRoute,
    metricsLoading,
    routeSlot,
    routeSpotId,
    routeLoading,
    onReportTariff: (spotId: string) => setReportDialog({ open: true, spotId }),
    footerSlot: <ParkingReportFeed />,
  };

  const sheetTitle = (() => {
    if (!routeSpot) {
      return destination
        ? `${displaySpots.length} parkir terdekat`
        : "Pilih tujuan untuk melihat parkir";
    }
    if (routeLoading) return "Menghitung rute…";
    if (walk.route && drive.route) {
      return `Total ± ${walk.route.durationMinutes + drive.route.durationMinutes} mnt · ${routeSpot.name}`;
    }
    if (walk.route) return `Parkir → tujuan · ${formatLeg(walk.route)}`;
    return routeSpot.name;
  })();

  // Kaki jalan kaki: parkir -> tujuan
  useEffect(() => {
    if (!routeSpotId || !destination) return;
    const spot = parkingCandidates.find((s) => s.id === routeSpotId);
    if (!spot) return;
    let cancelled = false;
    const key = `${destination.lat},${destination.lng}|${routeSpotId}|foot`;
    fetchLeg(spot, destination, "foot").then((data) => {
      if (cancelled) return;
      setWalkResult({
        key,
        route: data && {
          spotId: spot.id,
          spotName: spot.name,
          profile: "foot",
          approximate: data.source === "fallback",
          distanceMeters: data.distanceMeters,
          durationMinutes: data.durationMinutes,
          geometry: data.geometry,
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [routeSpotId, destination, parkingCandidates]);

  // Kaki berkendara: lokasi pengguna -> parkir (hanya parkir terpilih, hanya bila lokasi aktif)
  useEffect(() => {
    if (!routeSpotId || !origin) return;
    const spot = parkingCandidates.find((s) => s.id === routeSpotId);
    if (!spot) return;
    let cancelled = false;
    const key = `${origin.lat},${origin.lng}|${routeSpotId}|driving`;
    fetchLeg(origin, spot, "driving").then((data) => {
      if (cancelled) return;
      setDriveResult({
        key,
        route: data && {
          spotId: spot.id,
          spotName: spot.name,
          profile: "driving",
          approximate: data.source === "fallback",
          distanceMeters: data.distanceMeters,
          durationMinutes: data.durationMinutes,
          geometry: data.geometry,
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [routeSpotId, origin, parkingCandidates]);

  const visibleReports = useMemo(
    () =>
      reports.filter(
        (rep) =>
          rep.status !== "removed" &&
          (rep.vehicleScope === "semua" || rep.vehicleScope === vehicle),
      ),
    [reports, vehicle],
  );

  const nearbyReports = useMemo(
    () =>
      destination
        ? visibleReports.filter(
            (rep) =>
              haversineMeters(
                destination.lat,
                destination.lng,
                rep.lat,
                rep.lng,
              ) <= 1000,
          )
        : [],
    [destination, visibleReports],
  );

  const nearbyWarnings = useMemo(() => {
    const warnings: string[] = [];
    if (!destination) return warnings;
    for (const corridor of BANDUNG_RESTRICTED_CORRIDORS) {
      const nearCorridor = corridor.paths.some((path) =>
        path.some(
          ([lng, lat]) =>
            haversineMeters(destination.lat, destination.lng, lat, lng) <= 280,
        ),
      );
      if (nearCorridor) {
        warnings.push(`${corridor.title}: ${corridor.description}`);
      }
    }
    for (const rep of visibleReports) {
      if (
        haversineMeters(destination.lat, destination.lng, rep.lat, rep.lng) <=
        250
      ) {
        warnings.push(
          `Laporan warga (${rep.signType.replace("_", " ")}): ${
            rep.streetName || rep.notes || "Area terlarang"
          }`,
        );
      }
    }
    return warnings;
  }, [destination, visibleReports]);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-background">
      <a
        href="#panel-utama"
        className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:left-3 focus-visible:top-3 focus-visible:z-50 focus-visible:bg-background focus-visible:px-3 focus-visible:py-2 focus-visible:text-sm focus-visible:font-medium focus-visible:shadow-md"
      >
        Lewati ke panel perjalanan
      </a>
      {/* Full-bleed Map Viewport */}
      <ParkingMap
        desktopPanelExpanded={desktopPanelExpanded}
        mobileMapAreaRef={mobileMapAreaRef}
        spots={displaySpots}
        restrictedCorridors={BANDUNG_RESTRICTED_CORRIDORS}
        reports={visibleReports}
        destination={destination}
        selectedSpotId={selectedSpotId}
        focusParking={routeSpotId !== null}
        nearbySpots={spotsForVehicle}
        vehicle={vehicle}
        onPickNearby={(id) => {
          if (!destination) return;
          selectParking(id);
          setMobileExpanded(true);
        }}
        routeLegs={routeLegs}
        origin={routeSpotId ? origin : null}
        showZones={showZones}
        onSelectSpot={(id) => {
          selectParking(id);
          setMobileExpanded(true);
        }}
        onMapClick={(lat, lng) => {
          handleSelectDestination({
            name: `Titik Peta (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
            lat,
            lng,
          });
        }}
      />

      <div className="absolute right-14 top-3 z-10 hidden md:block">
        <ReportLauncherButton onClick={() => setChooserOpen(true)} />
      </div>

      {/* Desktop Floating Panel */}
      <details
        id="panel-utama"
        tabIndex={-1}
        open={desktopPanelExpanded}
        onToggle={(event) => setDesktopPanelExpanded(event.currentTarget.open)}
        className="group/panel fixed left-4 top-4 z-20 hidden open:bottom-4 open:w-102.5 md:block"
      >
        <summary
          className="relative z-10 flex h-11 cursor-pointer list-none items-center gap-2 rounded-xl border bg-background px-3 text-sm font-semibold shadow-md hover:bg-muted group-open/panel:absolute group-open/panel:right-3 group-open/panel:top-3 group-open/panel:size-9 group-open/panel:justify-center group-open/panel:border-transparent group-open/panel:bg-transparent group-open/panel:p-0 group-open/panel:text-muted-foreground group-open/panel:shadow-none group-open/panel:hover:bg-muted [&::-webkit-details-marker]:hidden"
          title={
            desktopPanelExpanded
              ? "Sembunyikan panel perjalanan"
              : "Tampilkan panel perjalanan"
          }
        >
          <PanelLeftOpen
            aria-hidden="true"
            className="size-4 group-open/panel:hidden"
          />
          <PanelLeftClose
            aria-hidden="true"
            className="hidden size-4 group-open/panel:block"
          />
          <span className="group-open/panel:sr-only">
            {desktopPanelExpanded ? "Sembunyikan panel perjalanan" : "Panel perjalanan"}
          </span>
        </summary>
        <aside className="absolute inset-0 flex flex-col overflow-hidden rounded-2xl border bg-background/95 shadow-2xl backdrop-blur-md">
          <header className="flex flex-col gap-3 border-b p-4">
            <div className="flex flex-col gap-1">
              <h1>
                <Image
                  src="/brand/parkir-bandung-horizontal.png"
                  alt="Parkir Bandung"
                  width={321}
                  height={105}
                  className="h-auto w-44"
                  unoptimized
                />
              </h1>
              <p className="text-xs text-muted-foreground">
                Peta parkir, tarif zona &amp; hindari derek
              </p>
            </div>
            <TripPlanner
              showOrigin={routeSpotId !== null}
              destinationName={destination?.name ?? ""}
              destinationKey={destKey}
              originLabel={origin?.label ?? null}
              onSelectOrigin={handleSelectOrigin}
              locating={locating}
              geoError={geoError}
              onLocate={handleLocate}
              onClearOrigin={handleClearOrigin}
              onClearDestination={handleClearDestination}
              onReset={handleReset}
              onSelectDestination={handleSelectDestination}
            />
          </header>

          <div className="flex-1 overflow-y-auto p-4">
            <ParkingPanel
              {...routePanelProps}
              hasDestination={destination !== null}
              destinationName={destination?.name ?? "Belum ada tujuan"}
              zoneId={detectedZone?.id ?? null}
              vehicle={vehicle}
              spots={displaySpots}
              selectedSpotId={selectedSpotId}
              nearbyWarnings={nearbyWarnings}
              nearbyReports={nearbyReports}
              ratedReportIds={ratedReportIds}
              onRateReport={handleRateReport}
              showZones={showZones}
              onToggleZones={() => setShowZones((prev) => !prev)}
            />
          </div>
          <ContributeFooter className="border-t" />
        </aside>
      </details>

      {/* Mobile Top Search Bar */}
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col md:hidden">
        <div className="pointer-events-auto relative z-10 mx-3 mt-3 shrink-0 rounded-2xl border bg-background/95 p-2 shadow-lg backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            {mobilePlannerVisible && (
              <Image
                src="/brand/parkir-bandung-horizontal.png"
                alt="Parkir Bandung"
                width={321}
                height={105}
                className="ml-1.5 mr-auto h-auto w-32 min-w-0"
                unoptimized
              />
            )}
            {routeSpot && origin && destination && (
              <button
                type="button"
                aria-controls="pemilih-perjalanan-mobile"
                aria-expanded={mobilePlannerVisible}
                aria-label={
                  mobilePlannerVisible ? "Ringkas panel perjalanan" : undefined
                }
                onClick={() => setEditingMobileTrip(!mobilePlannerVisible)}
                className={`flex h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-left hover:bg-muted ${
                  mobilePlannerVisible ? "shrink-0" : "min-w-0 flex-1"
                }`}
              >
                {mobilePlannerVisible ? (
                  <ChevronUp aria-hidden="true" className="size-4" />
                ) : (
                  <>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-primary">
                        Ubah perjalanan
                      </span>
                      <span className="block truncate text-sm font-medium">
                        {destination.name}
                      </span>
                    </span>
                    <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
                  </>
                )}
              </button>
            )}
            <ReportLauncherButton
              onClick={() => setChooserOpen(true)}
              className="max-md:min-h-11"
            />
          </div>
          <div
            id="pemilih-perjalanan-mobile"
            hidden={!mobilePlannerVisible}
            className="mt-2"
          >
            <TripPlanner
              showOrigin={routeSpotId !== null}
              destinationName={destination?.name ?? ""}
              destinationKey={destKey}
              originLabel={origin?.label ?? null}
              onSelectOrigin={handleSelectOrigin}
              locating={locating}
              geoError={geoError}
              onLocate={handleLocate}
              onClearOrigin={handleClearOrigin}
              onClearDestination={handleClearDestination}
              onReset={handleReset}
              onSelectDestination={handleSelectDestination}
            />
          </div>
        </div>

        <div
          ref={mobileMapAreaRef}
          aria-hidden="true"
          className="min-h-[clamp(3.5rem,calc(100dvh-17.5rem),min(30dvh,14rem))] flex-1"
        />

        <MobileParkingSheet
          expanded={mobileExpanded}
          onExpandedChange={setMobileExpanded}
          title={sheetTitle}
        >
          <ParkingPanel
            {...routePanelProps}
            hasDestination={destination !== null}
            destinationName={destination?.name ?? "Belum ada tujuan"}
            zoneId={detectedZone?.id ?? null}
            vehicle={vehicle}
            spots={displaySpots}
            selectedSpotId={selectedSpotId}
            nearbyWarnings={nearbyWarnings}
            nearbyReports={nearbyReports}
            ratedReportIds={ratedReportIds}
            onRateReport={handleRateReport}
            showZones={showZones}
            onToggleZones={() => setShowZones((prev) => !prev)}
          />
          <ContributeFooter className="mt-4 border-t px-0" />
        </MobileParkingSheet>
      </div>
      <ReportChooserDialog
        open={chooserOpen}
        onOpenChange={setChooserOpen}
        onPick={(kind) => {
          setChooserOpen(false);
          if (kind === "sign") {
            setSignReport((p) => ({ open: true, session: p.session + 1 }));
          } else {
            setReportDialog({ open: true, spotId: null });
            setPlaceSession((n) => n + 1);
          }
        }}
      />
      <ReportSignDialog
        key={signReport.session}
        open={signReport.open}
        onOpenChange={(open) => setSignReport((p) => ({ ...p, open }))}
        defaultLat={destination?.lat ?? -6.9147}
        defaultLng={destination?.lng ?? 107.6098}
        onReportCreated={(rep) => setReports((prev) => [rep, ...prev])}
      />
      <ReportParkingDialog
        key={`${placeSession}-${reportDialog.spotId ?? "new"}`}
        open={reportDialog.open}
        onOpenChange={(open) => setReportDialog((prev) => ({ ...prev, open }))}
        spot={reportSpot}
        defaultLat={destination?.lat ?? -6.9147}
        defaultLng={destination?.lng ?? 107.6098}
      />
    </div>
  );
}
