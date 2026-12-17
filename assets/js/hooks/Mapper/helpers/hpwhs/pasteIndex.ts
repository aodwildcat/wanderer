// hpwhs fork: "Assign Index on wormhole paste".
//
// With the setting on, every wormhole signature that has no number yet gets one the moment
// it is pasted: its index, chain and letter chain, plus the auto temp name. When you later
// jump through it, linking keeps that number and the new system takes the hole's temp name.
// Holes already linked to a system are left alone.
import { calculateBookmarkIndex, numberToLetters } from '@/hooks/Mapper/helpers/bookmarkFormatHelper';
import { parseSignatureCustomInfo } from '@/hooks/Mapper/helpers/parseSignatureCustomInfo';
import { SignatureGroup, SystemSignature } from '@/hooks/Mapper/types';

export type PasteIndexSettings = {
  index_on_paste?: boolean;
  bookmark_auto_temp_name?: string;
  bookmark_wormholes_start_at_zero?: boolean;
  bookmark_custom_mapping?: { chain_separator?: string };
};

type Input<T extends SystemSignature> = {
  added: T[];
  updated: T[];
  /** The system's signatures before the paste. */
  existing: SystemSignature[];
  settings: PasteIndexSettings | null | undefined;
  systemId: string;
  /** Signatures of every loaded system, used to find the parent chain. */
  systemSignatures: Record<string, SystemSignature[]>;
  systemTempName?: string | null;
};

const autoTempName = (mode: string | undefined, index: number, chained: string, letters: string, zero: boolean) => {
  switch (mode) {
    case 'index':
      return `${index}`;
    case 'index_letter':
      return numberToLetters(index, zero);
    case 'chain_index':
      return chained;
    case 'chain_index_letters':
      return letters;
    default:
      return undefined;
  }
};

const needsIndex = (sig: SystemSignature) =>
  sig.group === SignatureGroup.Wormhole &&
  !sig.linked_system &&
  typeof parseSignatureCustomInfo(sig.custom_info).bookmark_index !== 'number';

/** The added and updated lists, with numbers filled in on unnumbered wormholes. */
export const assignPasteIndexes = <T extends SystemSignature>({
  added,
  updated,
  existing,
  settings,
  systemId,
  systemSignatures,
  systemTempName,
}: Input<T>): { added: T[]; updated: T[] } => {
  if (!settings?.index_on_paste) return { added, updated };

  const todo = [...added, ...updated].filter(needsIndex).sort((a, b) => a.eve_id.localeCompare(b.eve_id));
  if (todo.length === 0) return { added, updated };

  // This system's signatures as they will be after the paste, updated as numbers are given.
  const current = new Map<string, SystemSignature>(existing.map(s => [s.eve_id, s]));
  [...updated, ...added].forEach(s => current.set(s.eve_id, s));

  const zero = !!settings.bookmark_wormholes_start_at_zero;
  const separator = settings.bookmark_custom_mapping?.chain_separator || '';
  const numbered = new Map<string, T>();

  todo.forEach(sig => {
    const sigs = { ...systemSignatures, [systemId]: Array.from(current.values()) };
    const calc = calculateBookmarkIndex(
      sigs,
      systemId,
      systemId,
      sig.eve_id,
      zero,
      separator,
      undefined,
      settings.bookmark_auto_temp_name,
      sig.temporary_name,
      systemTempName,
    );
    const info = {
      ...parseSignatureCustomInfo(sig.custom_info),
      bookmark_index: calc.index,
      bookmark_index_chained: calc.chained,
      bookmark_index_chained_letters: calc.chainedLetters,
    };
    const name =
      sig.temporary_name ||
      autoTempName(settings.bookmark_auto_temp_name, calc.index, calc.chained, calc.chainedLetters, zero);
    const out = { ...sig, custom_info: JSON.stringify(info), ...(name ? { temporary_name: name } : {}) };
    numbered.set(sig.eve_id, out);
    current.set(sig.eve_id, out);
  });

  const fill = (list: T[]) => list.map(s => numbered.get(s.eve_id) ?? s);
  return { added: fill(added), updated: fill(updated) };
};
