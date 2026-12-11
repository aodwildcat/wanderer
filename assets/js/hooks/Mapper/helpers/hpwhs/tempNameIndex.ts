// hpwhs fork: let a hand-typed temp name set a wormhole's bookmark index.
//
// Upstream keeps a hidden bookmark_index per wormhole signature and never looks at the
// temp name, so a hole hand-named "1" still gets index 2 in the copied bookmark, and the
// next new hole can be given "1" again. Here a temp name that reads as an index counts:
// it becomes that hole's index, and other holes skip it.

const DIGITS = /^\d+$/;

/**
 * The index a temp name stands for, or undefined if it isn't one.
 * mode is the user's bookmark_auto_temp_name setting. Letter modes are not read.
 * In chain mode ("121") the parent chain and separator are stripped first.
 */
export const indexFromTempName = (
  tempName: string | null | undefined,
  mode: string | undefined,
  parentChain?: string,
  separator: string = '',
): number | undefined => {
  const name = tempName?.trim();
  if (!name) return undefined;
  if (mode === 'index_letter' || mode === 'chain_index_letters') return undefined;

  if (mode === 'chain_index' && parentChain !== undefined) {
    const prefix = `${parentChain}${separator}`;
    if (!name.startsWith(prefix)) return undefined;
    const rest = name.slice(prefix.length);
    return DIGITS.test(rest) ? Number(rest) : undefined;
  }

  return DIGITS.test(name) ? Number(name) : undefined;
};

/**
 * True when a hole that already has an index carries a temp name that differs from it,
 * i.e. someone renamed it by hand. The caller then re-reads the index from the temp name
 * (and keeps the old one if the name isn't an index).
 */
export const tempNameDiffersFromIndex = (
  tempName: string | null | undefined,
  mode: string | undefined,
  info: { bookmark_index?: number; bookmark_index_chained?: string },
): boolean => {
  const name = tempName?.trim();
  if (!name || info.bookmark_index == null) return false;
  if (mode === 'index_letter' || mode === 'chain_index_letters') return false;
  const stored =
    mode === 'chain_index' ? (info.bookmark_index_chained ?? String(info.bookmark_index)) : String(info.bookmark_index);
  return name !== stored;
};
