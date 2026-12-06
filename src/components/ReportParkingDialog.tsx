"use client";

import { useMemo, useState } from "react";
import { Crosshair, Loader2, MapPinPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ParkingSpot } from "@/lib/geo";
import { isWithinBandungBounds } from "@/lib/geo";
import { ZONE_METADATA, formatRupiah } from "@/lib/regulations";
import {
  FEE_LABEL,
  PLACE_KIND_LABEL,
  VERDICT_LABEL,
  evaluateTariff,
  referenceTariff,
  zoneIdAt,
  type FeeKind,
  type ParkingReport,
  type PlaceKind,
} from "@/lib/parking-reports";
import { addParkingReport } from "@/lib/parking-reports-store";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Titik awal (tujuan terpilih atau pusat kota). */
  defaultLat: number;
  defaultLng: number;
  /** Bila diisi: laporan tarif tidak sesuai untuk tempat ini; bila kosong: tempat parkir baru. */
  spot?: ParkingSpot | null;
  onCreated?: (report: ParkingReport) => void;
}

const PLACE_KINDS = Object.keys(PLACE_KIND_LABEL) as PlaceKind[];

function placeKindOf(spot: ParkingSpot): PlaceKind {
  if (
    spot.category === "on_street_tpe" ||
    spot.category === "on_street_official" ||
    spot.category === "osm_street"
  )
    return "tepi_jalan";
  if (spot.category === "off_street_lot" || spot.category === "osm_lot")
    return "pelataran";
  return "gedung";
}

export function ReportParkingDialog({
  open,
  onOpenChange,
  spot,
  ...rest
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {spot ? "Lapor Tarif Tidak Sesuai" : "Lapor Tempat Parkir"}
          </DialogTitle>
          <DialogDescription>
            {spot
              ? `Tarif di ${spot.name} berbeda dari yang tertera? Laporkan agar warga lain tahu.`
              : "Tambahkan tempat parkir yang belum ada di peta. Zona dan kewajaran tarif dicek otomatis."}
          </DialogDescription>
        </DialogHeader>
        <ReportForm
          key={spot?.id ?? "new"}
          spot={spot ?? null}
          onClose={() => onOpenChange(false)}
          {...rest}
        />
      </DialogContent>
    </Dialog>
  );
}

function ReportForm({
  spot,
  defaultLat,
  defaultLng,
  onClose,
  onCreated,
}: Omit<Props, "open" | "onOpenChange" | "spot"> & {
  spot: ParkingSpot | null;
  onClose: () => void;
}) {
  const isTariff = spot !== null;
  const [name, setName] = useState((spot?.name ?? "").slice(0, 80));
  const [placeKind, setPlaceKind] = useState<PlaceKind>(
    spot ? placeKindOf(spot) : "pelataran",
  );
  const [fee, setFee] = useState<FeeKind>(isTariff ? "paid" : "unknown");
  const [motorRate, setMotorRate] = useState("");
  const [mobilRate, setMobilRate] = useState("");
  const [lat, setLat] = useState((spot?.lat ?? defaultLat).toFixed(5));
  const [lng, setLng] = useState((spot?.lng ?? defaultLng).toFixed(5));
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const latN = Number(lat);
  const lngN = Number(lng);
  const inCity = isWithinBandungBounds(latN, lngN);
  const zoneId = useMemo(
    () => (inCity ? zoneIdAt(latN, lngN) : null),
    [inCity, latN, lngN],
  );
  const motorN = motorRate === "" ? null : Number(motorRate);
  const mobilN = mobilRate === "" ? null : Number(mobilRate);
  const verdict = evaluateTariff({
    zoneId,
    placeKind,
    fee,
    motorRate: fee === "paid" ? motorN : null,
    mobilRate: fee === "paid" ? mobilN : null,
  });
  const refMotor = referenceTariff(zoneId, placeKind, "motor");
  const refMobil = referenceTariff(zoneId, placeKind, "mobil");

  function useGps() {
    if (!navigator.geolocation)
      return setError("Browser tidak mendukung geolokasi.");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLat(p.coords.latitude.toFixed(5));
        setLng(p.coords.longitude.toFixed(5));
        setError(null);
      },
      () => setError("Gagal mengambil GPS. Pastikan izin lokasi aktif."),
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/parking-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: isTariff ? "tariff_mismatch" : "new_place",
          name,
          placeKind,
          lat: latN,
          lng: lngN,
          fee,
          motorRate: fee === "paid" ? motorRate : null,
          mobilRate: fee === "paid" ? mobilRate : null,
          spotId: spot?.id,
          notes,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        report?: ParkingReport;
        mode?: string;
      };
      if (!res.ok || !json.report) {
        setError(json.error ?? "Gagal mengirim laporan.");
        return;
      }
      addParkingReport(json.report, json.mode === "supabase");
      onCreated?.(json.report);
      onClose();
    } catch {
      setError("Terjadi kesalahan jaringan saat mengirim laporan.");
    } finally {
      setSubmitting(false);
    }
  }

  const verdictTone =
    verdict === "melebihi"
      ? "border-destructive/40 bg-destructive/10 text-destructive"
      : verdict === "sesuai" || verdict === "gratis"
        ? "border-emerald-600/30 bg-emerald-50 text-emerald-800"
        : "border-amber-500/40 bg-amber-50 text-amber-900";

  return (
    <form
      onSubmit={submit}
      className="mt-2 flex max-h-[70vh] flex-col gap-3 overflow-y-auto pr-1"
    >
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="pk-name" className="text-xs font-medium">
          Nama tempat parkir
        </label>
        <Input
          id="pk-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          readOnly={isTariff}
          maxLength={80}
          placeholder="Mis. Parkiran Toko Buku Alun-alun"
        />
      </div>

      {!isTariff && (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium">Jenis tempat</span>
          <Select
            value={placeKind}
            onValueChange={(v) => v && setPlaceKind(v as PlaceKind)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {PLACE_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {PLACE_KIND_LABEL[k]}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      )}

      {!isTariff && (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium">Berbayar atau gratis?</span>
          <ToggleGroup
            value={[fee]}
            onValueChange={(v) => v[0] && setFee(v[0] as FeeKind)}
            variant="outline"
            className="w-full"
          >
            {(Object.keys(FEE_LABEL) as FeeKind[]).map((k) => (
              <ToggleGroupItem key={k} value={k} className="flex-1">
                {FEE_LABEL[k]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      )}

      {fee === "paid" && (
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="pk-motor" className="text-xs font-medium">
              {isTariff ? "Tarif motor ditagih /jam" : "Tarif motor /jam"}
            </label>
            <Input
              id="pk-motor"
              inputMode="numeric"
              value={motorRate}
              onChange={(e) => setMotorRate(e.target.value.replace(/\D/g, ""))}
              placeholder="Rp"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="pk-mobil" className="text-xs font-medium">
              {isTariff ? "Tarif mobil ditagih /jam" : "Tarif mobil /jam"}
            </label>
            <Input
              id="pk-mobil"
              inputMode="numeric"
              value={mobilRate}
              onChange={(e) => setMobilRate(e.target.value.replace(/\D/g, ""))}
              placeholder="Rp"
            />
          </div>
        </div>
      )}

      {!isTariff && (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium">Lokasi (Kota Bandung)</span>
            <Button type="button" variant="outline" size="sm" onClick={useGps}>
              <Crosshair className="size-3.5" />
              Ambil GPS
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Input
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              aria-label="Latitude"
            />
            <Input
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              aria-label="Longitude"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Awalnya terisi lokasi tujuan Anda; ubah atau pakai GPS bila Anda
            sedang di tempatnya.
          </p>
        </div>
      )}

      <div
        className="flex flex-col gap-1 rounded-lg border bg-muted/30 p-3 text-xs"
        aria-live="polite"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium">Cek zonasi</span>
          {inCity && zoneId ? (
            <Badge
              variant="outline"
              style={{ borderColor: ZONE_METADATA[zoneId].color }}
            >
              {ZONE_METADATA[zoneId].name}
            </Badge>
          ) : (
            <Badge variant="destructive">Di luar Kota Bandung</Badge>
          )}
        </div>
        {inCity && zoneId && fee === "paid" && (
          <p className="text-muted-foreground">
            Acuan {refMotor?.basis ?? "—"}: motor{" "}
            {refMotor
              ? refMotor.min === refMotor.max
                ? formatRupiah(refMotor.min)
                : `${formatRupiah(refMotor.min)}–${formatRupiah(refMotor.max)}`
              : "tidak ada"}
            , mobil{" "}
            {refMobil
              ? refMobil.min === refMobil.max
                ? formatRupiah(refMobil.min)
                : `${formatRupiah(refMobil.min)}–${formatRupiah(refMobil.max)}`
              : "tidak ada"}{" "}
            per jam.
          </p>
        )}
        {inCity && fee === "paid" && (motorN !== null || mobilN !== null) && (
          <p
            className={`mt-1 rounded-md border px-2 py-1.5 font-medium ${verdictTone}`}
          >
            {VERDICT_LABEL[verdict]}
            {verdict === "melebihi" &&
              " — laporan ini akan masuk feed komunitas sebagai dugaan tarif tidak sesuai."}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="pk-notes" className="text-xs font-medium">
          Catatan (opsional)
        </label>
        <Input
          id="pk-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={300}
          placeholder="Mis. ditagih Rp5.000 flat tanpa karcis"
        />
      </div>

      <Button type="submit" disabled={submitting || !inCity} className="w-full">
        {submitting ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Mengirim…
          </>
        ) : (
          <>
            <MapPinPlus className="size-4" />
            Kirim Laporan
          </>
        )}
      </Button>
    </form>
  );
}
