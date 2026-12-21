// hpwhs fork: saved column widths for widget tables, one entry per table in localStorage.
export type ColumnWidths = Record<string, number>;

export const MIN_COLUMN_WIDTH = 24;
export const DEFAULT_COLUMN_WIDTH = 80;
const PREFIX = 'hpwhs:columnWidths:';

export const storageKey = (tableKey: string) => `${PREFIX}${tableKey}`;

export const parseWidths = (raw: string | null): ColumnWidths => {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: ColumnWidths = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.round(v);
    }
    return out;
  } catch {
    return {};
  }
};

export const loadWidths = (tableKey: string): ColumnWidths => {
  try {
    return parseWidths(localStorage.getItem(storageKey(tableKey)));
  } catch {
    return {};
  }
};

export const saveWidths = (tableKey: string, widths: ColumnWidths) => {
  try {
    if (Object.keys(widths).length === 0) localStorage.removeItem(storageKey(tableKey));
    else localStorage.setItem(storageKey(tableKey), JSON.stringify(widths));
  } catch {
    // storage full or blocked: widths just won't be remembered
  }
};

export const clampWidth = (w: number, min = MIN_COLUMN_WIDTH) => Math.max(min, Math.round(w));

/** Total width of the given columns, using DEFAULT_COLUMN_WIDTH for any without a saved width. */
export const sumWidths = (widths: ColumnWidths, keys: string[]) =>
  keys.reduce((sum, k) => sum + (widths[k] ?? DEFAULT_COLUMN_WIDTH), 0);

/** The column id from a PrimeReact header cell carrying our `hpwhs-rc--<id>` marker class. */
export const columnIdOf = (el: Element | null | undefined): string | undefined => {
  if (!el) return undefined;
  for (const c of Array.from(el.classList)) {
    if (c.startsWith('hpwhs-rc--')) return c.slice('hpwhs-rc--'.length);
  }
  return undefined;
};
