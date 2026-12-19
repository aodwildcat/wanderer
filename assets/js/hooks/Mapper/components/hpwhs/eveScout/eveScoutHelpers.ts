// hpwhs fork: sorting and time-left helpers for the Thera and Turnur widgets.

export type EveScoutHub = 'thera' | 'turnur';

export type EveScoutConnection = {
  id: string;
  system_id: number;
  system_name: string;
  region_name?: string | null;
  security?: string | null;
  hub_signature?: string | null;
  system_signature?: string | null;
  wh_type?: string | null;
  wh_exits_outward?: boolean;
  ship_size?: number | null;
  expires_at: string;
};

export type SortKey = 'security' | 'system' | 'region' | 'time';

/** Hours until the connection expires (0 if already past), or null if the date is unreadable. */
export const hoursLeft = (expiresAt: string, now: number): number | null => {
  const t = Date.parse(expiresAt);
  if (Number.isNaN(t)) return null;
  return Math.max(0, (t - now) / 3_600_000);
};

const text = (v?: string | null) => (v ?? '').toLowerCase();
const sec = (v?: string | null) => {
  const n = parseFloat(v ?? '');
  return Number.isNaN(n) ? -99 : n;
};

export const sortConnections = (
  list: EveScoutConnection[],
  key: SortKey,
  desc: boolean,
  now: number,
): EveScoutConnection[] => {
  const value = (c: EveScoutConnection): number | string => {
    switch (key) {
      case 'security':
        return sec(c.security);
      case 'system':
        return text(c.system_name);
      case 'region':
        return text(c.region_name);
      case 'time':
        return hoursLeft(c.expires_at, now) ?? -1;
    }
  };

  return [...list].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    const cmp = va < vb ? -1 : va > vb ? 1 : text(a.system_name).localeCompare(text(b.system_name));
    return desc ? -cmp : cmp;
  });
};
