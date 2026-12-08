"use client";

import { useSyncExternalStore } from "react";
import { getOffStreetTariffSchedule, PERWAL_50_2026_EFFECTIVE_AT } from "./regulations";

function subscribe(onChange: () => void) {
  let timer: number | undefined;
  function check() {
    window.clearTimeout(timer);
    onChange();
    const remaining = PERWAL_50_2026_EFFECTIVE_AT - Date.now();
    if (remaining > 0) {
      // Browser timers take a signed 32-bit delay.
      timer = window.setTimeout(check, Math.min(remaining, 2_147_483_647));
    }
  }

  check();
  document.addEventListener("visibilitychange", check);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", check);
  };
}

export function useOffStreetTariffSchedule() {
  return useSyncExternalStore(
    subscribe,
    getOffStreetTariffSchedule,
    () => getOffStreetTariffSchedule(0),
  );
}
