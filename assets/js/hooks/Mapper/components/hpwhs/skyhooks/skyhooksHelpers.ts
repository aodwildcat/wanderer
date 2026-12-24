// hpwhs fork: helpers for the Skyhooks widget.

/** One raidable skyhook as the bridge reports it, plus `jumps` added by Wanderer. */
export type Skyhook = {
  system_id: number;
  system: string;
  region?: string;
  security?: number;
  planet: string;
  reagent?: string;
  open: boolean;
  start: string;
  end: string;
  est_value?: number | null;
  est_exact?: boolean;
  max_value?: number | null;
  last_raid?: string | null;
  raids?: number;
  kills24?: number | null;
  sov?: string;
  jumps: number;
};

export type SkyhookSortKey = 'jumps' | 'system' | 'window' | 'est' | 'max';

export const formatIsk = (v: number | null | undefined): string => {
  if (v === null || v === undefined || !Number.isFinite(v)) return '';
  const a = Math.abs(v);
  if (a >= 1e9) return `${(v / 1e9).toFixed(a >= 1e10 ? 1 : 2)}B`;
  if (a >= 1e6) return `${Math.round(v / 1e6)}M`;
  if (a >= 1e3) return `${Math.round(v / 1e3)}K`;
  return `${Math.round(v)}`;
};

/** "-0.1" style key for SECURITY_FOREGROUND_CLASSES. */
export const securityKey = (sec: number | undefined): string =>
  sec === undefined || !Number.isFinite(sec) ? '' : (Math.round(sec * 10) / 10).toFixed(1);

/** "Superionic Ice" -> "Ice", "Magmatic Gas" -> "Magmatic". */
export const reagentShort = (r: string | undefined): string => {
  if (!r) return '';
  if (/ice/i.test(r)) return 'Ice';
  if (/magmatic/i.test(r)) return 'Magmatic';
  return r;
};

export const formatDuration = (ms: number): string => {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${String(m % 60).padStart(2, '0')}m`;
};

/**
 * The raid window relative to `now` (the bridge's clock, see `bridgeNow`):
 * open and closing, upcoming, or over.
 */
export const windowState = (s: Pick<Skyhook, 'start' | 'end'>, now: number) => {
  const start = Date.parse(s.start);
  const end = Date.parse(s.end);
  if (now >= end) return { kind: 'over' as const, text: 'closed', sortValue: Number.MAX_SAFE_INTEGER };
  if (now >= start)
    return { kind: 'open' as const, text: `open, ${formatDuration(end - now)} left`, sortValue: end - now };
  return { kind: 'soon' as const, text: `opens in ${formatDuration(start - now)}`, sortValue: 1e12 + (start - now) };
};

/**
 * The bridge's "now": its answer time plus however long ago we got it. Keeps window times right
 * even when the bridge's clock (or a dev copy pinned to one moment) differs from the browser's.
 */
export const bridgeNow = (generatedAt: string | undefined, receivedAt: number, now: number): number => {
  const g = generatedAt ? Date.parse(generatedAt) : NaN;
  return Number.isFinite(g) ? g + (now - receivedAt) : now;
};

export const ageText = (iso: string | null | undefined, now: number): string => {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const h = Math.max(0, (now - t) / 3600000);
  if (h < 1) return `${Math.round(h * 60)}m ago`;
  if (h < 48) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
};

export const sortSkyhooks = (rows: Skyhook[], key: SkyhookSortKey, desc: boolean, now: number): Skyhook[] => {
  const val = (s: Skyhook): number | string => {
    switch (key) {
      case 'jumps':
        return s.jumps;
      case 'system':
        return s.system.toLowerCase();
      case 'window':
        return windowState(s, now).sortValue;
      case 'est':
        return s.est_value ?? -1;
      case 'max':
        return s.max_value ?? -1;
    }
  };
  return [...rows].sort((a, b) => {
    const va = val(a);
    const vb = val(b);
    const c = va < vb ? -1 : va > vb ? 1 : 0;
    if (c !== 0) return desc ? -c : c;
    return (b.est_value ?? -1) - (a.est_value ?? -1); // ties: most valuable first
  });
};
