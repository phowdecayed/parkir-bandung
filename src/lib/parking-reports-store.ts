"use client";

import { useSyncExternalStore } from "react";
import { nextReportStatus, type ParkingReport } from "@/lib/parking-reports";

const KEY = "parkir-bdg:parking-reports:v1";
const VOTED_KEY = `${KEY}:voted`;
const EMPTY: ParkingReport[] = [];

type Mode = "unknown" | "supabase" | "local_demo";

let mode: Mode = "unknown";
let local: ParkingReport[] | null = null;
let remote: ParkingReport[] = [];
let merged: ParkingReport[] | null = null;
let started = false;
const listeners = new Set<() => void>();

function loadLocal(): ParkingReport[] {
  if (local) return local;
  try {
    const raw = localStorage.getItem(KEY);
    local = raw ? (JSON.parse(raw) as ParkingReport[]) : [];
  } catch {
    local = [];
  }
  return local;
}

function emit() {
  merged = null;
  listeners.forEach((l) => l());
}

function saveLocal(next: ParkingReport[]) {
  local = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, 200)));
  } catch {
    // penyimpanan penuh/diblokir: tetap di memori sesi
  }
}

function snapshot(): ParkingReport[] {
  if (!merged) merged = mode === "supabase" ? remote : loadLocal();
  return merged;
}

async function refresh() {
  try {
    const res = await fetch("/api/parking-reports");
    if (!res.ok) return;
    const json = (await res.json()) as {
      mode?: Mode;
      reports?: ParkingReport[];
    };
    mode = json.mode === "supabase" ? "supabase" : "local_demo";
    remote = json.reports ?? [];
    emit();
  } catch {
    mode = "local_demo";
    emit();
  }
}

/** persisted=true bila server menyimpannya bersama (Supabase); false = hanya di perangkat ini. */
export function addParkingReport(report: ParkingReport, persisted = false) {
  if (persisted) {
    mode = "supabase";
    remote = [report, ...remote.filter((r) => r.id !== report.id)];
  } else {
    saveLocal([report, ...loadLocal()]);
  }
  emit();
}

function votedIds(): string[] {
  try {
    return JSON.parse(localStorage.getItem(VOTED_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}

/** Satu suara per laporan per perangkat. Mengembalikan false bila sudah memilih atau gagal. */
export async function voteParkingReport(
  id: string,
  vote: "confirm" | "remove",
): Promise<boolean> {
  const voted = votedIds();
  if (voted.includes(id)) return false;

  let res: { mode?: Mode; report?: ParkingReport } | null = null;
  try {
    const r = await fetch("/api/parking-reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, vote }),
    });
    if (!r.ok) return false;
    res = (await r.json()) as { mode?: Mode; report?: ParkingReport };
  } catch {
    return false;
  }

  try {
    localStorage.setItem(VOTED_KEY, JSON.stringify([...voted, id]));
  } catch {}

  if (res.mode === "supabase" && res.report) {
    const updated = res.report;
    remote = remote
      .map((r) => (r.id === id ? updated : r))
      .filter((r) => r.status !== "removed");
  } else {
    saveLocal(
      loadLocal().map((r) => {
        if (r.id !== id) return r;
        const confirmationsCount =
          r.confirmationsCount + (vote === "confirm" ? 1 : 0);
        const removalsCount = r.removalsCount + (vote === "remove" ? 1 : 0);
        return {
          ...r,
          confirmationsCount,
          removalsCount,
          status: nextReportStatus(confirmationsCount, removalsCount),
        };
      }),
    );
  }
  emit();
  return true;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!started) {
    started = true;
    void refresh();
  }
  return () => listeners.delete(cb);
}

export function useParkingReports(): ParkingReport[] {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}
