"use client";

import { useState } from "react";
import { Camera, Crosshair, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { SignReportRecord } from "@/data/bandung-seed";
import {
  DEFAULT_SIGN_EXTENT_M,
  HEADING_OPTIONS,
  MAX_SIGN_EXTENT_M,
  MIN_SIGN_EXTENT_M,
} from "@/lib/sign-extent";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
} from "@/lib/upload-validation";

interface ReportSignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLat: number;
  defaultLng: number;
  onReportCreated: (report: SignReportRecord) => void;
}

const SIGN_OPTIONS = [
  { value: "p_coret", label: "Rambu P Coret (Dilarang Parkir)" },
  { value: "s_coret", label: "Rambu S Coret (Dilarang Stop)" },
  { value: "rawan_derek", label: "Titik Rawan Gembok / Derek Dishub" },
  { value: "jukir_liar", label: "Jukir Liar / Getok Tarif" },
] as const;

const VEHICLE_OPTIONS = [
  { value: "semua", label: "Semua Kendaraan (Motor & Mobil)" },
  { value: "motor", label: "Khusus Motor (R2)" },
  { value: "mobil", label: "Khusus Mobil (R4)" },
] as const;

export function ReportSignDialog({
  open,
  onOpenChange,
  defaultLat,
  defaultLng,
  onReportCreated,
}: ReportSignDialogProps) {
  const [signType, setSignType] = useState<string>("p_coret");
  const [vehicleScope, setVehicleScope] = useState<string>("semua");
  const [lat, setLat] = useState(defaultLat.toFixed(5));
  const [lng, setLng] = useState(defaultLng.toFixed(5));
  const [streetName, setStreetName] = useState("");
  const [notes, setNotes] = useState("");
  const [heading, setHeading] = useState<string>("tidak");
  const [extent, setExtent] = useState("");
  const [amount, setAmount] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleUseGps() {
    if (!navigator.geolocation) {
      setError("Browser tidak mendukung geolokasi.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(5));
        setLng(pos.coords.longitude.toFixed(5));
        setError(null);
      },
      () => setError("Gagal mengambil GPS. Pastikan izin lokasi aktif."),
    );
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const selected = e.target.files?.[0] ?? null;
    if (!selected) {
      setFile(null);
      return;
    }
    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        selected.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number],
      )
    ) {
      setError("Format foto wajib JPG, PNG, atau WebP.");
      e.target.value = "";
      setFile(null);
      return;
    }
    if (selected.size > MAX_UPLOAD_BYTES) {
      setError("Ukuran foto melebihi batas maksimal 2 MB.");
      e.target.value = "";
      setFile(null);
      return;
    }
    setFile(selected);
  }

  const isParkStopSign = signType === "p_coret" || signType === "s_coret";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!file) {
      setError("Foto bukti geo-tag wajib dilampirkan.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("signType", signType);
      formData.append("vehicleScope", vehicleScope);
      formData.append("lat", lat);
      formData.append("lng", lng);
      formData.append("streetName", streetName);
      formData.append("notes", notes);
      if (isParkStopSign && heading !== "tidak") {
        formData.append("headingDeg", heading);
        if (extent.trim()) formData.append("extentM", extent.trim());
      }
      if (signType === "jukir_liar" && amount.trim()) {
        formData.append("amountCharged", amount.trim());
      }
      formData.append("photo", file);

      const res = await fetch("/api/reports", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        error?: string;
        report?: SignReportRecord;
      };

      if (!res.ok || !json.report) {
        setError(json.error ?? "Gagal mengirim laporan.");
        return;
      }

      onReportCreated(json.report);
      onOpenChange(false);
      setFile(null);
      setNotes("");
      setStreetName("");
      setHeading("tidak");
      setExtent("");
      setAmount("");
    } catch {
      setError("Terjadi kesalahan jaringan saat mengirim laporan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] gap-3 overflow-y-auto p-5 sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Lapor Rambu / Titik Rawan Parkir</DialogTitle>
          <DialogDescription>
            Laporan geo-tag membantu pengendara menghindari derek &amp; pungli.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium">Jenis Laporan</span>
              <Select
                value={signType}
                onValueChange={(val) => {
                  if (val) setSignType(val);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih jenis laporan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {SIGN_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium">
                Berlaku Untuk Kendaraan
              </span>
              <Select
                value={vehicleScope}
                onValueChange={(val) => {
                  if (val) setVehicleScope(val);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pilih kendaraan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {VEHICLE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          {signType === "jukir_liar" && (
            <div className="flex flex-col gap-1">
              <label htmlFor="amountCharged" className="text-xs font-medium">
                Jumlah yang ditagih, rupiah (Opsional)
              </label>
              <Input
                id="amountCharged"
                inputMode="numeric"
                value={amount}
                onChange={(e) =>
                  setAmount(e.target.value.replace(/\D/g, "").slice(0, 7))
                }
                placeholder="Mis. 5000"
              />
            </div>
          )}

          {isParkStopSign && (
            <div className="grid gap-3 border bg-muted/25 p-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium">
                  Arah kendaraan yang dilarang
                </span>
                <Select
                  value={heading}
                  onValueChange={(val) => {
                    if (val) setHeading(val);
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih arah" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="tidak">
                        Tidak tahu (hanya titik)
                      </SelectItem>
                      {HEADING_OPTIONS.map((opt) => (
                        <SelectItem key={opt.deg} value={String(opt.deg)}>
                          {`Kendaraan menuju ${opt.label}`}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              {heading !== "tidak" && (
                <div className="flex flex-col gap-1">
                  <label htmlFor="extentM" className="text-xs font-medium">
                    Jarak papan tambahan (m)
                  </label>
                  <Input
                    id="extentM"
                    inputMode="numeric"
                    value={extent}
                    onChange={(e) =>
                      setExtent(e.target.value.replace(/\D/g, "").slice(0, 3))
                    }
                    placeholder={`Baku ${DEFAULT_SIGN_EXTENT_M} m`}
                    aria-describedby="extentM-hint"
                  />
                </div>
              )}
              {heading !== "tidak" && (
                <p
                  id="extentM-hint"
                  className="text-xs text-muted-foreground sm:col-span-2"
                >
                  {`Berlaku ${DEFAULT_SIGN_EXTENT_M} m searah lalu lintas atau sesuai papan tambahan (PM 13/2014 Pasal 42). Jarak papan: ${MIN_SIGN_EXTENT_M} sampai ${MAX_SIGN_EXTENT_M} m.`}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium">
              Koordinat Geo-Tag (Bandung)
            </span>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
              <Input
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="Latitude"
                aria-label="Latitude"
              />
              <Input
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder="Longitude"
                aria-label="Longitude"
              />
              <Button
                type="button"
                variant="outline"
                onClick={handleUseGps}
                aria-label="Ambil koordinat dari GPS"
              >
                <Crosshair className="size-3.5" />
                GPS
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="streetName" className="text-xs font-medium">
                Nama Jalan / Patokan
              </label>
              <Input
                id="streetName"
                value={streetName}
                onChange={(e) => setStreetName(e.target.value)}
                placeholder="Contoh: Jl. Braga depan Gedung Merdeka"
                maxLength={120}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="notes" className="text-xs font-medium">
                Catatan Tambahan (Opsional)
              </label>
              <Input
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Mis. sering ada patroli derek Sabtu-Minggu"
                maxLength={300}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="photoUpload" className="text-xs font-medium">
              Foto Bukti (Wajib • JPG/PNG/WebP • Maks 2 MB)
            </label>
            <label
              htmlFor="photoUpload"
              className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-input px-3 py-2.5 text-xs text-muted-foreground hover:bg-accent"
            >
              <Camera className="size-4 shrink-0 text-primary" />
              <span className="truncate">
                {file
                  ? `${file.name} (${Math.round(file.size / 1024)} KB)`
                  : "Pilih atau ambil foto rambu..."}
              </span>
            </label>
            <input
              id="photoUpload"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={handleFileChange}
              className="sr-only"
            />
          </div>

          <Button
            type="submit"
            disabled={submitting}
            className="sticky bottom-0 mt-1 w-full"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Memvalidasi &amp; Mengirim...
              </>
            ) : (
              "Kirim Laporan Komunitas"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
