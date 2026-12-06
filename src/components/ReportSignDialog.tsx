"use client";

import { useState } from "react";
import { Camera, Crosshair, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_UPLOAD_BYTES,
} from "@/lib/upload-validation";

interface ReportSignDialogProps {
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
  defaultLat,
  defaultLng,
  onReportCreated,
}: ReportSignDialogProps) {
  const [open, setOpen] = useState(false);
  const [signType, setSignType] = useState<string>("p_coret");
  const [vehicleScope, setVehicleScope] = useState<string>("semua");
  const [lat, setLat] = useState(defaultLat.toFixed(5));
  const [lng, setLng] = useState(defaultLng.toFixed(5));
  const [streetName, setStreetName] = useState("");
  const [notes, setNotes] = useState("");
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
      setOpen(false);
      setFile(null);
      setNotes("");
      setStreetName("");
    } catch {
      setError("Terjadi kesalahan jaringan saat mengirim laporan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setLat(defaultLat.toFixed(5));
          setLng(defaultLng.toFixed(5));
        }
      }}
    >
      <DialogTrigger
        render={
          <Button variant="destructive" size="sm" className="gap-1.5">
            <ShieldAlert className="size-4" />
            Lapor Rambu
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Lapor Rambu / Titik Rawan Parkir</DialogTitle>
          <DialogDescription>
            Bantu pengendara Bandung menghindari derek &amp; pungli dengan
            laporan geo-tag.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-3">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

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
            <span className="text-xs font-medium">Berlaku Untuk Kendaraan</span>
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

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium">
                Koordinat Geo-Tag (Bandung)
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleUseGps}
              >
                <Crosshair className="size-3.5" />
                Ambil GPS
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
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
            </div>
          </div>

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

          <Button type="submit" disabled={submitting} className="mt-1 w-full">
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
