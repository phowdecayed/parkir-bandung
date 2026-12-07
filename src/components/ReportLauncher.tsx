"use client";

import { MapPinPlus, Megaphone, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Satu pintu masuk pelaporan; pilihannya dijelaskan di dialog, bukan lewat dua tombol yang mirip. */
export function ReportLauncherButton({
  onClick,
  className,
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      aria-haspopup="dialog"
      className={`h-11 gap-2 rounded-xl border-border bg-background/95 px-3 text-sm shadow-md backdrop-blur-md ${className ?? ""}`}
    >
      <Megaphone data-icon="inline-start" />
      Lapor
    </Button>
  );
}

const OPTIONS = [
  {
    key: "place" as const,
    icon: MapPinPlus,
    title: "Tempat parkir atau tarif",
    description:
      "Tambah tempat parkir yang belum ada di peta, atau laporkan tarif yang tidak sesuai.",
  },
  {
    key: "sign" as const,
    icon: ShieldAlert,
    title: "Rambu larangan atau titik rawan",
    description:
      "Rambu P/S coret, titik rawan gembok dan derek, atau jukir liar. Wajib dengan foto.",
  },
];

export function ReportChooserDialog({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (kind: "place" | "sign") => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apa yang ingin Anda laporkan?</DialogTitle>
          <DialogDescription>
            Laporan warga membantu pengendara lain. Pilih salah satu.
          </DialogDescription>
        </DialogHeader>
        <ul className="mt-3 flex flex-col gap-2">
          {OPTIONS.map(({ key, icon: Icon, title, description }) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => onPick(key)}
                className="flex min-h-14 w-full cursor-pointer items-start gap-3 border border-input bg-background p-3 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Icon
                  className="mt-0.5 size-5 shrink-0 text-primary"
                  aria-hidden
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-foreground">
                    {title}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {description}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
