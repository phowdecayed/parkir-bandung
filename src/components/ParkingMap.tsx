"use client";

import { DEFAULT_SIGN_EXTENT_M, signExtentLine } from "@/lib/sign-extent";
import {
  PLACE_KIND_SHORT,
  formatParkingSpotTariff,
  spotPlaceKind,
  spotSourceLabel,
} from "@/lib/parking-reports";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Layers } from "lucide-react";
import * as maplibregl from "maplibre-gl";
import type { ParkingSpot, ParkingSpotWithDistance } from "@/lib/geo";
import { KOTA_BANDUNG_BOUNDARY } from "@/lib/geo";
import zoneStreets from "@/data/zone-streets.json";
import zoneAreas from "@/data/zone-areas.json";
import type { RestrictedCorridor, SignReportRecord } from "@/data/bandung-seed";
import { ZONE_METADATA, formatRupiah, type VehicleType, type ZoneId } from "@/lib/regulations";
import { useOffStreetTariffSchedule } from "@/lib/use-off-street-tariff-schedule";

// Turbopack tidak otomatis menemukan web worker MapLibre; tanpa ini source GeoJSON
// (zona, koridor, rute) tidak pernah dimuat ("Worker failed to load").
if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl(
    new URL(
      "maplibre-gl/dist/maplibre-gl-worker.mjs",
      import.meta.url,
    ).toString(),
  );
}

export interface ActiveMapRoute {
  spotId: string;
  spotName: string;
  profile: "foot" | "driving";
  distanceMeters: number;
  durationMinutes: number;
  /** true bila server routing tidak tersedia dan jarak hanya perkiraan garis lurus */
  approximate?: boolean;
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
}

interface ParkingMapProps {
  desktopPanelExpanded: boolean;
  mobileMapAreaRef: React.RefObject<HTMLDivElement | null>;
  spots: ParkingSpotWithDistance[];
  restrictedCorridors: RestrictedCorridor[];
  reports: SignReportRecord[];
  /** null = belum memilih tujuan (peta menampilkan seluruh kota). */
  destination: { lat: number; lng: number; name: string } | null;
  selectedSpotId: string | null;
  focusParking: boolean;
  /** Semua parkir lain di sekitar (selain pin utama), digambar sebagai ikon kecil yang bisa diklik. */
  nearbySpots: ParkingSpot[];
  vehicle: VehicleType;
  onPickNearby: (spotId: string) => void;
  /** Kaki rute yang sudah siap: jalan kaki (parkir -> tujuan) dan/atau berkendara (lokasi saya -> parkir) */
  routeLegs: ActiveMapRoute[];
  origin: { lat: number; lng: number } | null;
  showZones: boolean;
  onSelectSpot: (spotId: string) => void;
  onMapClick: (lat: number, lng: number) => void;
}

interface MobileMapInsets {
  top: number;
  bottom: number;
  height: number;
  width: number;
}

const PARKING_FADE_MS = 180;

function readMobileMapInsets(canvas: HTMLElement, area: HTMLElement | null) {
  const available = area?.getBoundingClientRect();
  if (!available?.height) return null;
  const map = canvas.getBoundingClientRect();
  return {
    top: Math.max(0, Math.round(available.top - map.top)),
    bottom: Math.max(0, Math.round(map.bottom - available.bottom)),
    height: Math.round(available.height),
    width: Math.round(map.width),
  };
}

function mobileCameraPadding(insets: MobileMapInsets | null, side: number) {
  const clearance = Math.min(56, Math.round((insets?.height ?? 0) / 3));
  return {
    top: (insets?.top ?? 0) + clearance,
    bottom: (insets?.bottom ?? 0) + clearance,
    left: side,
    right: side,
  };
}

function buildParkingMarkerHtml(
  isOffStreet: boolean,
  isSelected: boolean,
  motorOnly = false,
): string {
  const fill = isSelected
    ? "#047857"
    : motorOnly
      ? "#c2410c"
      : isOffStreet
        ? "#0f766e"
        : "#0284c7";
  const ring = isSelected
    ? "filter: drop-shadow(0 0 6px rgba(16,185,129,0.7));"
    : "filter: drop-shadow(0 3px 5px rgba(15,23,42,0.35));";
  const badgeIcon = isOffStreet
    ? `<rect x="7" y="6" width="18" height="16" rx="3.5" fill="white" fill-opacity="0.18" stroke="white" stroke-width="1.5"/>`
    : `<circle cx="16" cy="14" r="8.5" fill="white" fill-opacity="0.18" stroke="white" stroke-width="1.5"/>`;

  return `
    <svg width="34" height="42" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="${ring}">
      <path d="M16 1C8.268 1 2 7.268 2 15C2 24.5 16 38.5 16 38.5C16 38.5 30 24.5 30 15C30 7.268 23.732 1 16 1Z" fill="${fill}" stroke="white" stroke-width="2"/>
      ${badgeIcon}
      <text x="16" y="18.5" text-anchor="middle" fill="white" font-family="system-ui, sans-serif" font-size="12" font-weight="800">${motorOnly ? "M" : "P"}</text>
    </svg>
  `;
}

function buildSignMarkerHtml(signType: string): string {
  const shadow = "filter: drop-shadow(0 2px 4px rgba(15,23,42,0.35));";
  if (signType === "s_coret" || signType === "p_coret") {
    // Rambu resmi: lingkaran merah, huruf hitam, satu garis diagonal merah
    // (kiri-atas ke kanan-bawah) di atas huruf. S = dilarang berhenti, P = dilarang parkir.
    const letter = signType === "s_coret" ? "S" : "P";
    const label =
      signType === "s_coret" ? "Dilarang berhenti" : "Dilarang parkir";
    return `
      <svg width="34" height="34" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Rambu ${label}" style="${shadow}">
        <circle cx="17" cy="17" r="14.5" fill="white" stroke="#e11d1d" stroke-width="3.2"/>
        <text x="17" y="23" text-anchor="middle" fill="#111" font-family="Arial, system-ui, sans-serif" font-size="19" font-weight="800">${letter}</text>
        <line x1="8.2" y1="8.2" x2="25.8" y2="25.8" stroke="#e11d1d" stroke-width="3.4" stroke-linecap="butt"/>
      </svg>
    `;
  }

  // rawan_derek / jukir_liar -> warning triangle sign
  const symbol = signType === "jukir_liar" ? "Rp" : "!";
  return `
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg" style="${shadow}">
      <path d="M15 3L28 26H2L15 3Z" fill="#fef3c7" stroke="#dc2626" stroke-width="2.5" stroke-linejoin="round"/>
      <text x="15" y="22.5" text-anchor="middle" fill="#991b1b" font-family="system-ui, sans-serif" font-size="${signType === "jukir_liar" ? "9" : "13"}" font-weight="800">${symbol}</text>
    </svg>
  `;
}

function drawParkingIcon(letter: string, color: string): ImageData {
  const size = 48;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 26px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letter, size / 2, size / 2 + 2);
  return ctx.getImageData(0, 0, size, size);
}

function nearbyIconId(spot: ParkingSpot): string {
  if (spot.vehicles?.length === 1 && spot.vehicles[0] === "motor")
    return "pk-motor";
  return spot.category === "osm_street" || spot.category.startsWith("on_street")
    ? "pk-street"
    : "pk-lot";
}

export function ParkingMap({
  spots,
  restrictedCorridors,
  reports,
  destination,
  selectedSpotId,
  focusParking,
  nearbySpots,
  vehicle,
  onPickNearby,
  routeLegs,
  origin,
  showZones,
  onSelectSpot,
  onMapClick,
  desktopPanelExpanded,
  mobileMapAreaRef,
}: ParkingMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const parkingMarkersRef = useRef(new Map<string, {
    marker: maplibregl.Marker;
    button: HTMLButtonElement;
  }>());
  const nearbyPopupRef = useRef<{
    popup: maplibregl.Popup;
    spotId: string;
    tariff: HTMLParagraphElement;
  } | null>(null);
  const nearbyTariffTextRef = useRef<(spotId: string) => string | undefined>(() => undefined);
  const tariffSchedule = useOffStreetTariffSchedule();
  const destMarkerRef = useRef<maplibregl.Marker | null>(null);
  const originMarkerRef = useRef<maplibregl.Marker | null>(null);
  const onMapClickRef = useRef(onMapClick);
  const showZonesRef = useRef(showZones);
  const onSelectSpotRef = useRef(onSelectSpot);
  const onPickNearbyRef = useRef(onPickNearby);
  const focusParkingRef = useRef(focusParking);
  const desktopPanelExpandedRef = useRef(desktopPanelExpanded);
  useEffect(() => {
    onMapClickRef.current = onMapClick;
    showZonesRef.current = showZones;
    onSelectSpotRef.current = onSelectSpot;
    onPickNearbyRef.current = onPickNearby;
    focusParkingRef.current = focusParking;
    desktopPanelExpandedRef.current = desktopPanelExpanded;
  });

  useEffect(() => {
    const vehicleLabel = vehicle === "motor" ? "Motor" : "Mobil";
    function getTariffText(spotId: string) {
      const spot = nearbySpots.find(({ id }) => id === spotId);
      return spot && `${vehicleLabel} · ${formatParkingSpotTariff(spot, vehicle, tariffSchedule)}`;
    }

    nearbyTariffTextRef.current = getTariffText;
    const open = nearbyPopupRef.current;
    if (open?.popup.isOpen()) {
      const text = getTariffText(open.spotId);
      if (text) open.tariff.textContent = text;
      else open.popup.remove();
    }
  }, [nearbySpots, vehicle, tariffSchedule]);
  const [mapReady, setMapReady] = useState(false);
  const [mobileInsets, setMobileInsets] = useState<MobileMapInsets | null>(null);

  useEffect(() => {
    const area = mobileMapAreaRef.current;
    const canvas = containerRef.current;
    const wrapper = canvas?.parentElement;
    if (!area || !canvas || !wrapper) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      const next = readMobileMapInsets(canvas, area);
      wrapper.style.setProperty("--mobile-sheet-height", `${next?.bottom ?? 0}px`);
      wrapper.style.setProperty("--mobile-map-height", `${next?.height ?? 0}px`);
      // Biarkan kontrol mengikuti drawer saat ditarik. Atur kamera setelah ukuran stabil.
      clearTimeout(timer);
      timer = setTimeout(() => {
        setMobileInsets((current) =>
          current?.top === next?.top &&
          current?.bottom === next?.bottom &&
          current?.height === next?.height &&
          current?.width === next?.width
            ? current
            : next,
        );
      }, 150);
    });
    observer.observe(canvas);
    for (const panel of area.parentElement?.children ?? []) observer.observe(panel);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [mobileMapAreaRef]);
  // Legenda tertutup bawaan; pengguna membukanya bila perlu.
  const [legendVisible, setLegendOpen] = useState(false);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const parkingMarkers = parkingMarkersRef.current;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            maxzoom: 19,
            attribution: "&copy; OpenStreetMap contributors",
          },
        },
        layers: [
          {
            id: "osm-muted",
            type: "raster",
            source: "osm",
            paint: {
              "raster-saturation": -0.45,
              "raster-brightness-min": 0.06,
              "raster-contrast": -0.08,
            },
          },
        ],
      },
      center: destination
        ? [destination.lng, destination.lat]
        : [107.6098, -6.9147],
      zoom: destination ? 14.8 : 11.6,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right",
    );

    map.on("load", () => {
      // Zonasi wilayah: tiap kelurahan diwarnai menurut zonanya (diturunkan dari ruas resmi).
      map.addSource("zone-areas", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: (
            zoneAreas as unknown as {
              n: string;
              z: ZoneId;
              r: [number, number][][];
            }[]
          ).map((a) => ({
            type: "Feature" as const,
            properties: {
              name: a.n,
              zone: a.z,
              color: ZONE_METADATA[a.z].color,
            },
            geometry: {
              type: "MultiPolygon" as const,
              coordinates: a.r.map((ring) => [ring]),
            },
          })),
        },
      });
      map.addLayer({
        id: "zone-areas-fill",
        type: "fill",
        source: "zone-areas",
        layout: { visibility: showZonesRef.current ? "visible" : "none" },
        paint: { "fill-color": ["get", "color"], "fill-opacity": 0.2 },
      });
      map.addLayer({
        id: "zone-areas-line",
        type: "line",
        source: "zone-areas",
        layout: { visibility: showZonesRef.current ? "visible" : "none" },
        paint: {
          "line-color": "#ffffff",
          "line-width": 1,
          "line-opacity": 0.7,
        },
      });

      // Ruas jalan parkir resmi (dataset Dishub) digambar di atas warna wilayah.
      const streetData = zoneStreets as unknown as Record<
        string,
        [number, number][][]
      >;
      map.addSource("zone-streets", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: (
            ["pinggiran", "penyangga", "pusat", "campuran"] as const
          ).map((id) => ({
            type: "Feature" as const,
            properties: {
              zone: id,
              color: id === "campuran" ? "#64748b" : ZONE_METADATA[id].color,
            },
            geometry: {
              type: "MultiLineString" as const,
              coordinates: streetData[id] ?? [],
            },
          })),
        },
      });
      map.addLayer({
        id: "zone-streets-casing",
        type: "line",
        source: "zone-streets",
        layout: {
          visibility: showZonesRef.current ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": "#ffffff",
          "line-opacity": 0.85,
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            11,
            2.6,
            15,
            6,
            18,
            10,
          ],
        },
      });
      map.addLayer({
        id: "zone-streets-line",
        type: "line",
        source: "zone-streets",
        layout: {
          visibility: showZonesRef.current ? "visible" : "none",
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": ["get", "color"],
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            11,
            1.4,
            15,
            3.6,
            18,
            6,
          ],
        },
      });

      // Redam area di luar batas Kota Bandung (Cimahi, Kab. Bandung, dll.).
      map.addSource("city-mask", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [105, -9],
                [111, -9],
                [111, -5],
                [105, -5],
                [105, -9],
              ],
              KOTA_BANDUNG_BOUNDARY,
            ],
          },
        },
      });
      map.addLayer({
        id: "city-mask-fill",
        type: "fill",
        source: "city-mask",
        paint: { "fill-color": "#e2e8f0", "fill-opacity": 0.62 },
      });
      map.addLayer({
        id: "city-boundary-line",
        type: "line",
        source: "city-mask",
        paint: {
          "line-color": "#475569",
          "line-width": 1.6,
          "line-opacity": 0.8,
        },
      });

      map.addSource("restricted-corridors", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: restrictedCorridors.map((c) => ({
            type: "Feature",
            properties: {
              title: c.title,
              type: c.restrictionType,
            },
            geometry: {
              type: "MultiLineString",
              coordinates: c.paths,
            },
          })),
        },
      });

      map.addLayer({
        id: "restricted-corridors-line",
        type: "line",
        source: "restricted-corridors",
        paint: {
          "line-color": "#dc2626",
          "line-width": 3.5,
          "line-dasharray": [2, 1.4],
          "line-opacity": 0.7,
        },
      });

      // Jangkauan larangan rambu P/S coret dari laporan warga (30 m atau sesuai papan tambahan).
      map.addSource("sign-extents", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "sign-extents-casing",
        type: "line",
        source: "sign-extents",
        layout: { "line-cap": "butt" },
        paint: {
          "line-color": "#ffffff",
          "line-width": 8,
          "line-opacity": 0.9,
        },
      });
      map.addLayer({
        id: "sign-extents-line",
        type: "line",
        source: "sign-extents",
        layout: { "line-cap": "butt" },
        paint: { "line-color": "#b91c1c", "line-width": 4.5 },
      });

      map.addSource("active-route", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: "active-route-casing",
        type: "line",
        source: "active-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#ffffff",
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 6, 18, 12],
          "line-opacity": 0.95,
        },
      });

      // Berkendara (lokasi saya -> parkir): garis solid biru
      map.addLayer({
        id: "active-route-driving",
        type: "line",
        source: "active-route",
        filter: [
          "all",
          ["==", ["get", "leg"], "driving"],
          ["!=", ["get", "approx"], true],
        ],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#2563eb",
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 3.5, 18, 8],
        },
      });

      // Jalan kaki (parkir -> tujuan): titik bulat hijau
      map.addLayer({
        id: "active-route-walking",
        type: "line",
        source: "active-route",
        filter: [
          "all",
          ["==", ["get", "leg"], "foot"],
          ["!=", ["get", "approx"], true],
        ],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#059669",
          "line-width": ["interpolate", ["linear"], ["zoom"], 12, 3.5, 18, 8],
          "line-dasharray": [0.01, 2],
        },
      });

      // Rute perkiraan (server routing tidak tersedia): garis lurus abu-abu putus-putus,
      // sengaja berbeda supaya tidak dikira jalur nyata.
      map.addLayer({
        id: "active-route-approx",
        type: "line",
        source: "active-route",
        filter: ["==", ["get", "approx"], true],
        layout: { "line-join": "round", "line-cap": "butt" },
        paint: {
          "line-color": "#64748b",
          "line-width": 2.5,
          "line-dasharray": [2, 2],
        },
      });

      map.addImage("pk-lot", drawParkingIcon("P", "#0f766e"), {
        pixelRatio: 2,
      });
      map.addImage("pk-street", drawParkingIcon("P", "#0369a1"), {
        pixelRatio: 2,
      });
      map.addImage("pk-motor", drawParkingIcon("M", "#c2410c"), {
        pixelRatio: 2,
      });
      map.addSource("nearby-parking", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "nearby-parking",
        type: "symbol",
        source: "nearby-parking",
        minzoom: 14.5,
        layout: {
          "icon-image": ["get", "icon"],
          "icon-size": [
            "interpolate",
            ["linear"],
            ["zoom"],
            14.5,
            0.55,
            17,
            0.8,
            19,
            1,
          ],
          "icon-allow-overlap": true,
          "icon-padding": 2,
        },
      });
      map.on("click", "nearby-parking", (e) => {
        if (focusParkingRef.current) return;
        const props = e.features?.[0]?.properties;
        const id = props?.id as string | undefined;
        if (!id) return;
        const geom = e.features?.[0]?.geometry as GeoJSON.Point;
        const box = document.createElement("div");
        box.style.cssText = "font-size:12px;max-width:200px;line-height:1.4;";
        const title = document.createElement("strong");
        title.textContent = String(props?.name ?? "Parkir");
        box.appendChild(title);
        if (props?.note) {
          const note = document.createElement("div");
          note.style.color = "#475569";
          note.textContent = String(props.note);
          box.appendChild(note);
        }
        const tariff = document.createElement("p");
        tariff.className = "mt-2 border-t pt-1.5 font-semibold";
        tariff.textContent = nearbyTariffTextRef.current(id) ?? "Tarif belum diketahui";
        box.appendChild(tariff);

        nearbyPopupRef.current?.popup.remove();
        const popup = new maplibregl.Popup({ offset: 14, closeButton: false })
          .setLngLat(geom.coordinates as [number, number])
          .setDOMContent(box)
          .addTo(map);
        nearbyPopupRef.current = { popup, spotId: id, tariff };
        onPickNearbyRef.current(id);
      });
      map.on("mouseenter", "nearby-parking", () => {
        if (!focusParkingRef.current) map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "nearby-parking", () => {
        map.getCanvas().style.cursor = "";
      });

      setMapReady(true);
      setMapInstance(map);
    });

    map.on("click", (e: maplibregl.MapMouseEvent) => {
      // Klik pada ikon parkir sekitar ditangani layer-nya, bukan memindahkan tujuan.
      if (
        !focusParkingRef.current &&
        map.getLayer("nearby-parking") &&
        map.queryRenderedFeatures(e.point, { layers: ["nearby-parking"] })
          .length > 0
      ) {
        return;
      }
      onMapClickRef.current(e.lngLat.lat, e.lngLat.lng);
    });

    mapRef.current = map;

    return () => {
      parkingMarkers.clear();
      map.remove();
      mapRef.current = null;
      setMapReady(false);
      setMapInstance(null);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const source = map.getSource("active-route") as
      maplibregl.GeoJSONSource | undefined;
    if (!source) return;

    source.setData({
      type: "FeatureCollection",
      features: routeLegs.map((leg) => ({
        type: "Feature" as const,
        properties: { leg: leg.profile, approx: leg.approximate === true },
        geometry: leg.geometry,
      })),
    });

    // Kaki mengemudi yang sangat panjang (mis. dari luar kota) tidak ikut di-fit,
    // supaya parkir dan rute jalan kaki tetap terbaca.
    const fitLegs = routeLegs.filter(
      (leg) => leg.profile === "foot" || leg.distanceMeters <= 12000,
    );
    const coords = fitLegs.flatMap((leg) => leg.geometry.coordinates);
    if (coords.length >= 2) {
      const bounds = new maplibregl.LngLatBounds(coords[0], coords[0]);
      for (const pt of coords) bounds.extend(pt);
      const isDesktop = window.innerWidth >= 768;
      map.fitBounds(bounds, {
        // Replace the padding applied by the destination flyTo.
        absolutePadding: true,
        padding: isDesktop
          ? {
              top: 90,
              bottom: 90,
              left: desktopPanelExpandedRef.current ? 450 : 80,
              right: 80,
            }
          : mobileCameraPadding(
              mobileInsets ??
                readMobileMapInsets(map.getContainer(), mobileMapAreaRef.current),
              40,
            ),
        maxZoom: 17.8,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 700,
      });
    }
  }, [routeLegs, mapReady, mobileInsets, mobileMapAreaRef]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    originMarkerRef.current?.remove();
    originMarkerRef.current = null;
    if (!origin) return;

    const el = document.createElement("div");
    el.title = "Lokasi saya";
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", "Lokasi saya");
    el.innerHTML = `
      <span class="absolute inset-0 animate-ping rounded-full bg-blue-500/40 motion-reduce:animate-none"></span>
      <span class="relative block size-4 rounded-full border-[3px] border-white bg-blue-600 shadow-md"></span>
    `;
    el.className = "relative size-4";

    originMarkerRef.current = new maplibregl.Marker({ element: el })
      .setLngLat([origin.lng, origin.lat])
      .addTo(map);
  }, [origin, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const visibility = showZones ? "visible" : "none";
    for (const id of [
      "zone-areas-fill",
      "zone-areas-line",
      "zone-streets-casing",
      "zone-streets-line",
    ]) {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visibility);
    }
  }, [showZones, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (destMarkerRef.current) {
      destMarkerRef.current.remove();
      destMarkerRef.current = null;
    }
    if (!destination) return;

    const el = document.createElement("div");
    el.className =
      "relative flex items-center justify-center cursor-grab active:cursor-grabbing";
    el.innerHTML = `
      <span class="absolute -bottom-1 inline-flex size-6 animate-ping rounded-full bg-slate-900/25 motion-reduce:animate-none"></span>
      <svg width="36" height="44" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 4px 6px rgba(15,23,42,0.4));">
        <path d="M16 1C8.268 1 2 7.268 2 15C2 24.5 16 38.5 16 38.5C16 38.5 30 24.5 30 15C30 7.268 23.732 1 16 1Z" fill="#0f172a" stroke="white" stroke-width="2"/>
        <circle cx="16" cy="14" r="5.5" fill="white"/>
        <circle cx="16" cy="14" r="2.5" fill="#0f172a"/>
      </svg>
    `;
    el.title = `${destination.name} (Geser pin untuk pindah lokasi)`;

    const destMarker = new maplibregl.Marker({
      element: el,
      anchor: "bottom",
      draggable: true,
    })
      .setLngLat([destination.lng, destination.lat])
      .addTo(map);

    destMarker.on("dragend", () => {
      const pos = destMarker.getLngLat();
      onMapClickRef.current(pos.lat, pos.lng);
    });

    destMarkerRef.current = destMarker;

    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 768;
    map.flyTo({
      center: [destination.lng, destination.lat],
      zoom: 14.8,
      padding: isDesktop
        ? {
            left: desktopPanelExpandedRef.current ? 430 : 60,
            right: 60,
            top: 60,
            bottom: 60,
          }
        : mobileCameraPadding(
            readMobileMapInsets(map.getContainer(), mobileMapAreaRef.current),
            20,
          ),
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 750,
      essential: true,
    });
  }, [destination, mobileMapAreaRef]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const markers = parkingMarkersRef.current;
    const spotIds = new Set(spots.map((spot) => spot.id));
    for (const [id, { marker }] of markers) {
      if (!spotIds.has(id)) {
        marker.remove();
        markers.delete(id);
      }
    }

    for (const spot of spots) {
      const isSelected = spot.id === selectedSpotId;
      const isHidden = focusParking && !isSelected;
      const isOffStreet =
        !spot.category.startsWith("on_street") &&
        spot.category !== "osm_street";
      const motorOnly = spot.vehicles?.length === 1 && spot.vehicles[0] === "motor";

      // Keep the same element across route changes so its opacity can transition.
      let entry = markers.get(spot.id);
      if (!entry) {
        const wrapper = document.createElement("div");
        const button = document.createElement("button");
        button.type = "button";
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          onSelectSpotRef.current(spot.id);
        });
        wrapper.appendChild(button);
        const marker = new maplibregl.Marker({ element: wrapper, anchor: "bottom" })
          .setLngLat([spot.lng, spot.lat])
          .addTo(map);
        entry = { marker, button };
        markers.set(spot.id, entry);
      }

      const { marker, button } = entry;
      const position = marker.getLngLat();
      if (position.lat !== spot.lat || position.lng !== spot.lng) {
        marker.setLngLat([spot.lng, spot.lat]);
      }
      marker.getElement().inert = isHidden;
      button.className = `cursor-pointer transition-[opacity,visibility,transform] duration-[180ms] motion-reduce:transition-none ${
        isHidden ? "invisible opacity-0" : "visible opacity-100"
      } ${isSelected ? "scale-115" : "hover:scale-110"}`;
      button.innerHTML = buildParkingMarkerHtml(isOffStreet, isSelected, motorOnly);
      button.title = spot.name;
      button.setAttribute("aria-label", `Parkir ${motorOnly ? "motor " : ""}${spot.name}`);
      button.setAttribute("aria-pressed", String(isSelected));
    }
  }, [spots, selectedSpotId, focusParking, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer("nearby-parking")) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateOpacity = () => {
      map.setPaintProperty("nearby-parking", "icon-opacity-transition", {
        duration: reducedMotion.matches ? 0 : PARKING_FADE_MS,
        delay: 0,
      });
      map.setPaintProperty("nearby-parking", "icon-opacity", focusParking ? 0 : 1);
    };
    updateOpacity();
    if (focusParking) {
      nearbyPopupRef.current?.popup.remove();
      map.getCanvas().style.cursor = "";
    }
    reducedMotion.addEventListener("change", updateOpacity);
    return () => reducedMotion.removeEventListener("change", updateOpacity);
  }, [focusParking, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const markers: maplibregl.Marker[] = [];

    for (const rep of reports) {
      const wrapper = document.createElement("div");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "transition-transform hover:scale-110 cursor-pointer";
      btn.innerHTML = buildSignMarkerHtml(rep.signType);
      btn.title = `${rep.streetName || "Laporan Warga"}: ${rep.notes}`;
      btn.setAttribute("aria-label", rep.streetName || "Laporan rambu warga");
      wrapper.appendChild(btn);

      // Teks laporan berasal dari warga: dirakit sebagai node DOM + textContent, tidak pernah HTML.
      const box = document.createElement("div");
      box.style.cssText = "font-size:12px;max-width:210px;line-height:1.4;";
      const kind = document.createElement("strong");
      kind.style.color = "#b91c1c";
      kind.textContent = String(rep.signType).replace("_", " ").toUpperCase();
      const street = document.createElement("div");
      street.style.cssText = "font-weight:600;margin-top:2px;";
      street.textContent = rep.streetName || "Titik Komunitas";
      box.append(kind, street);
      if (rep.notes) {
        const note = document.createElement("p");
        note.style.cssText = "margin-top:4px;color:#475569;";
        note.textContent = rep.notes;
        box.appendChild(note);
      }
      if (signExtentLine(rep)) {
        const reach = document.createElement("div");
        reach.style.cssText = "margin-top:4px;color:#475569;";
        reach.textContent = `Larangan berlaku ${rep.extentM ?? DEFAULT_SIGN_EXTENT_M} m searah lalu lintas${rep.extentM ? " (papan tambahan)" : ""}.`;
        box.appendChild(reach);
      }
      if (typeof rep.amountCharged === "number") {
        const amount = document.createElement("div");
        amount.style.cssText = "margin-top:4px;color:#475569;";
        amount.textContent = `Ditagih ${formatRupiah(rep.amountCharged)}.`;
        box.appendChild(amount);
      }
      const score = document.createElement("div");
      score.style.cssText = "margin-top:6px;font-size:11px;color:#0f766e;";
      const reviewLabel = rep.status === "needs_review" ? "Perlu ditinjau · " : "";
      score.textContent = `${reviewLabel}${rep.confirmationsCount} akurat / ${rep.removalsCount} hoaks`;
      box.appendChild(score);
      const popup = new maplibregl.Popup({ offset: 16 }).setDOMContent(box);

      const marker = new maplibregl.Marker({ element: wrapper })
        .setLngLat([rep.lng, rep.lat])
        .setPopup(popup)
        .addTo(map);
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        marker.togglePopup();
      });
      // The button already turns Enter and Space into a click.
      btn.addEventListener("keypress", (event) => event.stopPropagation());
      markers.push(marker);
    }
    return () => markers.forEach((marker) => marker.remove());
  }, [reports, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource("sign-extents") as
      maplibregl.GeoJSONSource | undefined;
    if (!source) return;
    source.setData({
      type: "FeatureCollection",
      features: reports.flatMap((rep) => {
        const line = signExtentLine(rep);
        if (!line) return [];
        return [
          {
            type: "Feature" as const,
            properties: { id: rep.id },
            geometry: { type: "LineString" as const, coordinates: line },
          },
        ];
      }),
    });
  }, [reports, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const source = map.getSource("nearby-parking") as
      maplibregl.GeoJSONSource | undefined;
    if (!source) return;
    const pinned = new Set(spots.map((sp) => sp.id));
    source.setData({
      type: "FeatureCollection",
      features: nearbySpots
        .filter((sp) => !pinned.has(sp.id))
        .map((sp) => ({
          type: "Feature" as const,
          properties: {
            id: sp.id,
            icon: nearbyIconId(sp),
            name: sp.name,
            note: [
              PLACE_KIND_SHORT[spotPlaceKind(sp)],
              sp.vehicles?.length === 1 && sp.vehicles[0] === "motor"
                ? "Khusus motor"
                : "",
              sp.access === "customers" ? "Khusus pelanggan" : "",
              sp.parkingPosition,
              sp.source === "dishub" ? sp.notes : "",
              spotSourceLabel(sp.source),
              sp.source === "community" ? sp.legalBasis : "",
            ]
              .filter(Boolean)
              .join(" · "),
          },
          geometry: { type: "Point" as const, coordinates: [sp.lng, sp.lat] },
        })),
    });
  }, [nearbySpots, spots, mapReady]);

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        role="region"
        aria-label="Peta parkir Kota Bandung"
        aria-describedby="map-summary"
        className="h-full w-full"
      />
      <p id="map-summary" className="sr-only">
        Peta menampilkan {nearbySpots.length} titik parkir, zona tarif, dan area
        yang sering ditertibkan di Kota Bandung. Fokuskan peta lalu gunakan
        tombol panah untuk menggeser serta plus dan minus untuk zoom. Daftar
        parkir terdekat yang bisa dipilih dengan keyboard tersedia di panel
        setelah Anda memilih tujuan.
      </p>

      <div
        className="absolute right-3 bottom-[calc(var(--mobile-sheet-height,0px)+0.75rem)] z-10 flex flex-col items-end gap-2 md:bottom-12"
      >
        <section
          aria-label="Legenda peta"
          className={`overflow-hidden rounded-xl border bg-background/95 text-xs shadow-md backdrop-blur-md ${
            legendVisible ? "w-48" : "w-auto md:w-48"
          }`}
        >
          <button
            type="button"
            onClick={() => setLegendOpen(!legendVisible)}
            aria-expanded={legendVisible}
            aria-controls="legenda-peta"
            className="flex min-h-10 w-full cursor-pointer items-center gap-2 px-3 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <Layers className="size-4 shrink-0" aria-hidden />
            <span className="flex-1 text-left">Legenda</span>
            <ChevronDown
              className={`size-4 shrink-0 transition-transform motion-reduce:transition-none ${legendVisible ? "" : "rotate-180"}`}
              aria-hidden
            />
          </button>
          <div
            id="legenda-peta"
            hidden={!legendVisible}
            data-open={legendVisible}
            className="max-h-[max(2.5rem,calc(var(--mobile-map-height,35dvh)-3.5rem))] flex-col gap-2 overflow-y-auto overscroll-contain border-t px-3 py-2.5 data-[open=true]:flex md:max-h-none"
          >
            <LegendGroup title="Parkir">
              <LegendItem
                swatch={
                  <span className="inline-block size-2.5 rounded-full bg-teal-700" />
                }
                label="Gedung / pelataran"
              />
              <LegendItem
                swatch={
                  <span className="inline-block size-2.5 rounded-full bg-sky-600" />
                }
                label="Parkir tepi jalan"
              />
              <LegendItem
                swatch={
                  <span className="inline-block size-2.5 rounded-full bg-orange-700" />
                }
                label="Khusus motor"
              />
            </LegendGroup>
            <LegendGroup title="Laporan warga">
              {REPORT_LEGEND_ITEMS.map(({ type, label }) => (
                <LegendItem
                  key={type}
                  swatch={
                    <span
                      className="[&>svg]:size-4"
                      dangerouslySetInnerHTML={{ __html: buildSignMarkerHtml(type) }}
                    />
                  }
                  label={label}
                />
              ))}
              <LegendItem
                swatch={<span className="inline-block h-1 w-4 bg-red-700" />}
                label="Perkiraan jangkauan larangan rambu"
              />
            </LegendGroup>
            <LegendGroup title="Penertiban">
              <LegendItem
                swatch={
                  <span className="inline-block h-0 w-4 border-t-[3px] border-dashed border-red-600" />
                }
                label="Sering ditertibkan (belum diverifikasi)"
              />
            </LegendGroup>
            {showZones && (
              <LegendGroup title="Zona tarif">
                {(["pusat", "penyangga", "pinggiran"] as const).map((z) => (
                  <LegendItem
                    key={z}
                    swatch={
                      <span
                        className="inline-block size-3 rounded-sm border"
                        style={{
                          background: `${ZONE_METADATA[z].color}55`,
                          borderColor: ZONE_METADATA[z].color,
                        }}
                      />
                    }
                    label={`Zona ${z}`}
                  />
                ))}
              </LegendGroup>
            )}
          </div>
        </section>
      </div>

      <MapScale
        map={mapInstance}
        ready={mapReady}
        desktopPanelExpanded={desktopPanelExpanded}
      />
    </div>
  );
}

function LegendGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-foreground">{title}</span>
      {children}
    </div>
  );
}

function LegendItem({
  swatch,
  label,
}: {
  swatch: React.ReactNode;
  label: string;
}) {
  return (
    <span className="flex items-center gap-2 font-medium text-foreground">
      <span aria-hidden="true" className="flex w-4 shrink-0 justify-center">
        {swatch}
      </span>
      {label}
    </span>
  );
}

const REPORT_LEGEND_ITEMS = [
  { type: "p_coret", label: "Dilarang parkir" },
  { type: "s_coret", label: "Dilarang berhenti" },
  { type: "rawan_derek", label: "Rawan gembok atau derek" },
  { type: "jukir_liar", label: "Jukir liar / getok tarif" },
] as const;

const SCALE_STEPS = [1, 2, 5];
const SCALE_MAX_PX = 110;

/** Jarak "bulat" terbesar (1/2/5 × 10ⁿ meter) yang muat dalam batas lebar piksel. */
function niceDistance(maxMeters: number): number {
  const exp = Math.pow(10, Math.floor(Math.log10(maxMeters)));
  let best = exp;
  for (const m of SCALE_STEPS) if (m * exp <= maxMeters) best = m * exp;
  return best;
}

function formatDistance(m: number): string {
  return m >= 1000 ? `${m / 1000} km` : `${m} m`;
}

/** Skala grafis bersegmen; panjang batang dihitung dari meter per piksel pada lintang tengah peta. */
function MapScale({
  map,
  ready,
  desktopPanelExpanded,
}: {
  map: maplibregl.Map | null;
  ready: boolean;
  desktopPanelExpanded: boolean;
}) {
  const [scale, setScale] = useState<{ meters: number; px: number } | null>(
    null,
  );

  useEffect(() => {
    if (!map || !ready) return;
    const update = () => {
      const lat = map.getCenter().lat;
      // Zoom MapLibre memakai tile 512 px: m/px = 78271.517·cos(lat)/2^zoom
      const mpp =
        (78271.517 * Math.cos((lat * Math.PI) / 180)) /
        Math.pow(2, map.getZoom());
      const meters = niceDistance(mpp * SCALE_MAX_PX);
      const px = Math.round(meters / mpp);
      setScale((prev) =>
        prev && prev.meters === meters && prev.px === px
          ? prev
          : { meters, px },
      );
    };
    update();
    map.on("move", update);
    return () => {
      map.off("move", update);
    };
  }, [map, ready]);

  if (!scale) return null;
  const segments = scale.px < 48 ? 2 : 4;
  return (
    <div
      role="img"
      aria-label={`Skala peta: ${formatDistance(scale.meters)}`}
      className={`pointer-events-none absolute bottom-[calc(var(--mobile-sheet-height,0px)+0.75rem)] left-3 z-10 rounded-md border bg-background/95 px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur-md md:bottom-3 ${
        desktopPanelExpanded ? "md:left-[434px]" : ""
      }`}
    >
      <div className="flex items-center gap-2 whitespace-nowrap text-foreground">
        <div
          className="flex h-2 shrink-0 overflow-hidden border border-foreground"
          style={{ width: scale.px }}
          aria-hidden
        >
          {Array.from({ length: segments }, (_, i) => (
            <span
              key={i}
              className={`h-full flex-1 ${i % 2 === 0 ? "bg-foreground" : "bg-background"}`}
            />
          ))}
        </div>
        <span>{formatDistance(scale.meters)}</span>
      </div>
    </div>
  );
}
