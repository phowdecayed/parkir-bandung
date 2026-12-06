"use client";

import { useSyncExternalStore } from "react";
import type { ParkingReport } from "@/lib/parking-reports";

const KEY = "parkir-bdg:parking-reports:v1";
const EMPTY: ParkingReport[] = [];
let cache: ParkingReport[] | null = null;
const listeners = new Set<() => void>();

function load(): ParkingReport[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as ParkingReport[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function commit(next: ParkingReport[]) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, 200)));
  } catch {
    // penyimpanan penuh/diblokir: tetap simpan di memori sesi
  }
  listeners.forEach((l) => l());
}

export function addParkingReport(report: ParkingReport) {
  commit([report, ...load()]);
}

/** Pilih "confirm" (akurat) atau "remove" (hoaks/salah); sekali per laporan per perangkat. */
export function voteParkingReport(id: string, vote: "confirm" | "remove") {
  const voted = `${KEY}:voted`;
  let set: string[] = [];
  try {
    set = JSON.parse(localStorage.getItem(voted) ?? "[]") as string[];
  } catch {}
  if (set.includes(id)) return false;
  try {
    localStorage.setItem(voted, JSON.stringify([...set, id]));
  } catch {}
  commit(
    load().map((r) => {
      if (r.id !== id) return r;
      const confirmationsCount =
        r.confirmationsCount + (vote === "confirm" ? 1 : 0);
      const removalsCount = r.removalsCount + (vote === "remove" ? 1 : 0);
      const status: ParkingReport["status"] =
        removalsCount >= 3 && removalsCount > confirmationsCount
          ? "removed"
          : confirmationsCount >= 3
            ? "verified"
            : "pending";
      return { ...r, confirmationsCount, removalsCount, status };
    }),
  );
  return true;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useParkingReports(): ParkingReport[] {
  return useSyncExternalStore(subscribe, load, () => EMPTY);
}
