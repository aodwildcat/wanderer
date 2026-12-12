// hpwhs fork: how long a wormhole connection has been EOL, for the timer on the map.
import { TimeStatus } from '@/hooks/Mapper/types';

/** The two lifetimes counted as end-of-life. */
export const isEolStatus = (timeStatus: TimeStatus | undefined) =>
  timeStatus === TimeStatus._1h || timeStatus === TimeStatus._4h;

/** Whole minutes since `iso` (never negative), or null if it can't be read. */
export const eolMinutes = (iso: string | undefined | null, now: number): number | null => {
  if (!iso) return null;
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return null;
  return Math.max(0, Math.floor((now - at) / 60000));
};

const pad = (n: number) => `${n}`.padStart(2, '0');

/** 37m · 2h 05m · 1d 3h */
export const formatEolAge = (minutes: number): string => {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${pad(minutes % 60)}m`;
  return `${Math.floor(hours / 24)}d ${hours % 24}h`;
};

/** EVE time (UTC) as HH:MM. */
export const formatEveTime = (iso: string): string => {
  const d = new Date(iso);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};

/** The EOL time for a connection, whichever way round the map stores it. */
export const findEolSince = (times: Record<string, string>, source: string, target: string) =>
  times[`${source}_${target}`] ?? times[`${target}_${source}`];
