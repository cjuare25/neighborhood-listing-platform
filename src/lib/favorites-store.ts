"use client";

import { useSyncExternalStore } from "react";

export const FAVORITES_KEY = "neighborhood:favorites:v1";

export function decodeFavoriteIds(raw: string | null): number[] {
  if (!raw || raw.length > 20_000) return [];

  try {
    const value: unknown = JSON.parse(raw);
    if (
      !Array.isArray(value)
      || value.length > 1000
      || !value.every((id: unknown) =>
        typeof id === "number" && Number.isSafeInteger(id) && id > 0,
      )
    ) return [];

    return [...new Set(value as number[])];
  } catch {
    return [];
  }
}

interface Snapshot {
  ids: readonly number[];
  persistent: boolean;
}

const initial: Snapshot = { ids: [], persistent: true };
let snapshot = initial;
let lastRaw: string | null | undefined;
let memoryOnly = false;
const listeners = new Set<() => void>();

function getSnapshot(): Snapshot {
  if (typeof window === "undefined") return initial;
  if (memoryOnly) return snapshot;

  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (raw !== lastRaw) {
      lastRaw = raw;
      snapshot = { ids: decodeFavoriteIds(raw), persistent: true };
    }
  } catch {
    memoryOnly = true;
    snapshot = { ids: snapshot.ids, persistent: false };
  }

  return snapshot;
}

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  function onStorage(event: StorageEvent) {
    if (event.key === FAVORITES_KEY || event.key === null) notify();
  }

  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function toggleFavorite(id: number) {
  if (!Number.isSafeInteger(id) || id <= 0) return;

  const current = getSnapshot();
  const exists = current.ids.includes(id);
  if (!exists && current.ids.length >= 1000) return;

  const ids = exists
    ? current.ids.filter((value) => value !== id)
    : [...current.ids, id];

  if (!memoryOnly) {
    try {
      const raw = JSON.stringify(ids);
      window.localStorage.setItem(FAVORITES_KEY, raw);
      lastRaw = raw;
    } catch {
      memoryOnly = true;
    }
  }

  snapshot = { ids, persistent: !memoryOnly };
  notify();
}

export function useFavorites() {
  const current = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => initial,
  );

  return {
    favoriteIds: current.ids,
    persistent: current.persistent,
    limitReached: current.ids.length >= 1000,
    toggleFavorite,
  };
}
