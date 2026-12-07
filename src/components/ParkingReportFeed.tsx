"use client";

import { Check, Flag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ZONE_METADATA, formatRupiah } from "@/lib/regulations";
import {
  FEE_LABEL,
  PLACE_KIND_LABEL,
  VERDICT_LABEL,
  type ParkingReport,
} from "@/lib/parking-reports";
import {
  voteParkingReport,
  useParkingReports,
} from "@/lib/parking-reports-store";

function timeAgo(iso: string): string {
  const min = Math.max(
    1,
    Math.round((Date.now() - new Date(iso).getTime()) / 60000),
  );
  if (min < 60) return `${min} mnt lalu`;
  if (min < 1440) return `${Math.round(min / 60)} jam lalu`;
  return `${Math.round(min / 1440)} hari lalu`;
}

function rateLine(r: ParkingReport): string {
  if (r.fee === "free") return "Gratis";
  if (r.fee === "unknown") return "Tarif belum diketahui";
  const parts: string[] = [];
  if (r.motorRate !== null) parts.push(`motor ${formatRupiah(r.motorRate)}`);
  if (r.mobilRate !== null) parts.push(`mobil ${formatRupiah(r.mobilRate)}`);
  return parts.length ? `${parts.join(", ")} /jam` : FEE_LABEL[r.fee];
}

/** Feed laporan komunitas: tempat baru dan tarif tidak sesuai. */
export function ParkingReportFeed() {
  const reports = useParkingReports().filter((r) => r.status !== "removed");
  return (
    <section
      className="mt-2 flex flex-col gap-2.5 border-t pt-4"
      aria-labelledby="feed-title"
    >
      <div className="flex items-center justify-between">
        <h2 id="feed-title" className="text-sm font-semibold">
          Feed komunitas ({reports.length})
        </h2>
        <span className="text-xs text-muted-foreground">
          Tempat baru &amp; tarif
        </span>
      </div>
      {reports.length === 0 && (
        <Card className="gap-0 py-0">
          <CardContent className="p-4 text-center text-xs text-muted-foreground">
            Belum ada laporan. Lapor tempat parkir baru atau tarif yang tidak
            sesuai agar warga lain tahu.
          </CardContent>
        </Card>
      )}
      {reports.map((r) => (
        <Card key={r.id} className="gap-0 bg-muted/25 py-0">
          <CardContent className="flex flex-col gap-2 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{r.name}</div>
                <p className="text-xs text-muted-foreground">
                  {r.kind === "new_place" ? "Tempat baru" : "Tarif dilaporkan"}{" "}
                  · {PLACE_KIND_LABEL[r.placeKind]}
                  {r.zoneId ? ` · ${ZONE_METADATA[r.zoneId].name}` : ""} ·{" "}
                  {timeAgo(r.createdAt)}
                </p>
              </div>
              <Badge
                variant={r.verdict === "melebihi" ? "destructive" : "outline"}
                className="shrink-0 font-normal"
              >
                {VERDICT_LABEL[r.verdict]}
              </Badge>
            </div>
            <p className="text-xs">{rateLine(r)}</p>
            {r.notes && (
              <p className="text-xs text-muted-foreground">“{r.notes}”</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="max-md:h-9"
                onClick={() => voteParkingReport(r.id, "confirm")}
              >
                <Check className="size-3.5" />
                Akurat ({r.confirmationsCount})
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="max-md:h-9"
                onClick={() => voteParkingReport(r.id, "remove")}
              >
                <Flag className="size-3.5" />
                Hoaks ({r.removalsCount})
              </Button>
              {r.status === "verified" && (
                <Badge variant="secondary">Dikonfirmasi</Badge>
              )}
              {r.status === "needs_review" && (
                <Badge variant="secondary">Perlu ditinjau</Badge>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}
