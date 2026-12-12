// hpwhs fork: one shared copy of when each EOL connection went EOL, read by every connection on the map.
import { useSyncExternalStore } from 'react';

type State = { connections: Record<string, string>; now: number };

let state: State = { connections: {}, now: Date.now() };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export const setEolTimes = (connections: Record<string, string>) => {
  state = { connections, now: Date.now() };
  emit();
};

/** Moves the clock on so the timers keep counting between fetches. */
export const tickEolTimes = () => {
  state = { ...state, now: Date.now() };
  emit();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useEolTimes = () => useSyncExternalStore(subscribe, () => state);
