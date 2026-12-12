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

/**
 * The parent chain a system's temp name pins, for numbering the holes inside it.
 * Linking a hole copies its temp name ("121") onto the system it leads to, and only the
 * first hole linked in does that, so the system's temp name is the chain it hangs off.
 *
 * Returns the chain ("121", "1-2-1"), null for an explicit root ("0" or "00"),
 * or undefined when the name isn't a chain number (empty, "home", letters): the caller
 * then falls back to looking for the parent hole among loaded signatures.
 */
export const parentChainFromSystemTempName = (
  tempName: string | null | undefined,
  separator: string = '',
): string | null | undefined => {
  const name = tempName?.trim();
  if (!name) return undefined;
  if (name === '0' || name === '00') return null;
  const parts = separator ? name.split(separator) : [name];
  return parts.every(part => DIGITS.test(part)) ? name : undefined;
};
