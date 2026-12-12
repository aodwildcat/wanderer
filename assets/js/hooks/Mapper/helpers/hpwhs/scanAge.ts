// hpwhs fork: scan age and scan progress helpers (ideas from guarzo's and leesolway's forks).
import { SignatureGroup, SystemSignature } from '@/hooks/Mapper/types';

/** Tab colours by age, from guarzo's fork. `ancient` has no upper bound: no tab means never scanned. */
export const SCAN_AGE_COLORS = {
  fresh: '#388E3C',
  aging: '#E65100',
  stale: '#B71C1C',
  ancient: '#4A148C',
} as const;

const HOUR = 60 * 60 * 1000;

const SERVER_FORMAT = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

/**
 * Epoch millis for a server timestamp, or 0 if missing or unreadable.
 * Signature timestamps come as "2026/12/12 06:51:57", which is UTC but doesn't say so;
 * `new Date` would read it as local time (ages stuck at 0h west of UTC), so it is read
 * as UTC here. ISO-8601 strings that name their zone are read as they are.
 */
export const parseServerTimestamp = (value?: string | null): number => {
  if (!value) return 0;
  const m = SERVER_FORMAT.exec(value.trim());
  const ts = m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : new Date(value).getTime();
  return Number.isFinite(ts) ? ts : 0;
};

/** A signature counts as scanned once its group is known (not a plain "Cosmic Signature"). */
export const isSignatureIdentified = (sig: Pick<SystemSignature, 'group'>): boolean =>
  !!sig.group && sig.group !== SignatureGroup.CosmicSignature;

/** Newest signature timestamp in a list (the last paste), or 0. */
export const newestSignatureTime = (sigs: Pick<SystemSignature, 'updated_at' | 'inserted_at'>[]): number =>
  sigs.reduce((max, s) => Math.max(max, parseServerTimestamp(s.updated_at) || parseServerTimestamp(s.inserted_at)), 0);

/** Whole hours since `scannedAt`, never negative. */
export const scanAgeHours = (scannedAt: number, now: number): number =>
  Math.max(0, Math.floor((now - scannedAt) / HOUR));

export const scanAgeColor = (hours: number): string => {
  if (hours < 4) return SCAN_AGE_COLORS.fresh;
  if (hours <= 8) return SCAN_AGE_COLORS.aging;
  if (hours <= 12) return SCAN_AGE_COLORS.stale;
  return SCAN_AGE_COLORS.ancient;
};

/** Short label for the map tab: "0h" .. "23h", then "1d", "2d". */
export const formatScanAgeShort = (hours: number): string => (hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`);

/** Longer wording: "just now", "25 min ago", "3h ago", "2d 4h ago". */
export const formatScanAgeLong = (scannedAt: number, now: number): string => {
  const mins = Math.max(0, Math.floor((now - scannedAt) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return rest ? `${days}d ${rest}h ago` : `${days}d ago`;
};

export const scanPercent = (identified: number, total: number): number =>
  total > 0 ? Math.round((identified / total) * 100) : 0;

/** Signatures panel figures for one system, ignoring signatures pending delete. */
export const getScanProgress = (signatures: SystemSignature[]) => {
  const active = signatures.filter(s => !(s as { deleted?: boolean }).deleted);
  return {
    total: active.length,
    identified: active.filter(isSignatureIdentified).length,
    scannedAt: newestSignatureTime(active),
  };
};
