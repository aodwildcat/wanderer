// hpwhs fork: one shared copy of every system's scan info, read by each system box on the map.
import { useSyncExternalStore } from 'react';

export type SystemScanInfo = { scanned_at: string | null; total: number; identified: number };

type State = { systems: Record<string, SystemScanInfo>; now: number };

let state: State = { systems: {}, now: Date.now() };
const listeners = new Set<() => void>();

const emit = () => listeners.forEach(l => l());

export const setScanInfo = (systems: Record<string, SystemScanInfo>) => {
  state = { systems, now: Date.now() };
  emit();
};

/** Moves the clock on so ages shown on the map keep counting up between fetches. */
export const tickScanInfo = () => {
  state = { ...state, now: Date.now() };
  emit();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Scan info for one system (by solar system id) and the current time. */
export const useSystemScanInfo = (solarSystemId: string | number | undefined) =>
  useSyncExternalStore(subscribe, () => state).systems[`${solarSystemId}`] as SystemScanInfo | undefined;

export const useScanInfoNow = () => useSyncExternalStore(subscribe, () => state).now;
