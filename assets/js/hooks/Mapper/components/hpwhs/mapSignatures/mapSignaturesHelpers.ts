// hpwhs fork: filtering and sorting for the Map Signatures widget.

export type MapSignature = {
  eve_id: string;
  group?: string | null;
  kind?: string | null;
  name?: string | null;
  type?: string | null;
  description?: string | null;
  updated_at?: string | null;
  solar_system_id: number;
  linked_system_id?: number | null;
};

/** A signature plus what the browser knows about the system it is in. */
export type MapSignatureRow = MapSignature & {
  systemName: string;
  tempName: string;
};

export type SigSortKey = 'system' | 'group' | 'id' | 'name' | 'age';

// Signatures with no group yet are listed under "Cosmic Signature" (not yet scanned down).
export const UNKNOWN_GROUP = 'Cosmic Signature';
export const groupOf = (s: MapSignature) => (s.group && s.group.trim() ? s.group : UNKNOWN_GROUP);

/** What the Name column shows: the site name, or the wormhole type for wormholes. */
export const displayName = (s: MapSignature) => s.name?.trim() || s.type?.trim() || '';

const lc = (v?: string | null) => (v ?? '').toLowerCase();

export const filterSignatures = (rows: MapSignatureRow[], groups: string[], search: string): MapSignatureRow[] => {
  const wanted = new Set(groups);
  const q = search.trim().toLowerCase();
  return rows.filter(r => {
    if (!wanted.has(groupOf(r))) return false;
    if (!q) return true;
    return [r.eve_id, r.name, r.type, r.description, r.systemName, r.tempName].some(v => lc(v).includes(q));
  });
};

const ageMs = (s: MapSignature, now: number) => {
  const t = Date.parse(s.updated_at ?? '');
  return Number.isNaN(t) ? Number.MAX_SAFE_INTEGER : now - t;
};

export const sortSignatures = (
  rows: MapSignatureRow[],
  key: SigSortKey,
  desc: boolean,
  now: number,
): MapSignatureRow[] => {
  const value = (r: MapSignatureRow): string | number => {
    switch (key) {
      case 'system':
        return lc(r.tempName || r.systemName);
      case 'group':
        return lc(groupOf(r));
      case 'id':
        return lc(r.eve_id);
      case 'name':
        return lc(displayName(r));
      case 'age':
        return ageMs(r, now);
    }
  };

  return [...rows].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    let cmp = va < vb ? -1 : va > vb ? 1 : 0;
    if (cmp === 0) cmp = lc(a.systemName).localeCompare(lc(b.systemName)) || lc(a.eve_id).localeCompare(lc(b.eve_id));
    return desc ? -cmp : cmp;
  });
};

/** "5m", "3h", "2d" since the signature was last updated. */
export const formatAge = (updatedAt: string | null | undefined, now: number): string => {
  const t = Date.parse(updatedAt ?? '');
  if (Number.isNaN(t)) return '';
  const min = Math.max(0, Math.floor((now - t) / 60_000));
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
};
