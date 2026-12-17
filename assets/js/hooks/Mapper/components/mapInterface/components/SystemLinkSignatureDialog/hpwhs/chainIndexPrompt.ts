// hpwhs fork: when linking the hole you jumped through, ask for its chain number
// instead of taking the next free one.
import { calculateBookmarkIndex, numberToLetters } from '@/hooks/Mapper/helpers/bookmarkFormatHelper';
import { parseSignatureCustomInfo } from '@/hooks/Mapper/helpers/parseSignatureCustomInfo';
import { SystemSignature } from '@/hooks/Mapper/types';

export type ChainPrompt = {
  /** The parent chain plus separator, e.g. "12" or "1-2-". The typed number goes after it. */
  prefix: string;
  /** What would have been picked automatically. */
  suggested: number;
  /** Numbers other holes in this system already use. */
  taken: number[];
  /** The parent's letter chain plus separator, when known, for {chain_index_letters}. */
  letterPrefix?: string;
  startAtZero?: boolean;
};

type Settings = {
  bookmark_auto_temp_name?: string;
  bookmark_wormholes_start_at_zero?: boolean;
  bookmark_return_hole_ignore?: boolean;
  bookmark_custom_mapping?: { chain_separator?: string };
  index_after_jump?: boolean;
  index_on_paste?: boolean;
};

type PromptInput = {
  signature: SystemSignature;
  settings: Settings | null | undefined;
  systemSignatures: Record<string, SystemSignature[]>;
  sourceSystemUuid: string;
  sourceSolarSystemId: string;
  sourceSystemTempName?: string | null;
  targetSystemUuid?: string;
  targetSolarSystemId?: string;
};

/** The prompt to show for this hole, or null to link it the usual way. */
export const getChainPrompt = ({
  signature,
  settings,
  systemSignatures,
  sourceSystemUuid,
  sourceSolarSystemId,
  sourceSystemTempName,
  targetSystemUuid,
  targetSolarSystemId,
}: PromptInput): ChainPrompt | null => {
  // Only with "Assign Index after jump" on, and in numeric chain mode.
  if (!settings?.index_after_jump || settings.bookmark_auto_temp_name !== 'chain_index') return null;
  // With "Assign Index on wormhole paste" on, a hole numbered at paste keeps its number.
  const existingIndex = parseSignatureCustomInfo(signature.custom_info).bookmark_index;
  if (settings.index_on_paste && typeof existingIndex === 'number') return null;

  // A return hole gets the return-hole symbol, not a number: nothing to ask.
  if (settings.bookmark_return_hole_ignore) {
    const targetSigs = [
      ...(targetSystemUuid ? systemSignatures[targetSystemUuid] || [] : []),
      ...(targetSolarSystemId ? systemSignatures[targetSolarSystemId] || [] : []),
    ];
    if (targetSigs.some(sig => sig.linked_system?.solar_system_id?.toString() === sourceSolarSystemId)) return null;
  }

  const separator = settings.bookmark_custom_mapping?.chain_separator || '';
  const calculated = calculateBookmarkIndex(
    systemSignatures,
    sourceSystemUuid,
    sourceSolarSystemId,
    signature.eve_id,
    settings.bookmark_wormholes_start_at_zero,
    separator,
    undefined,
    'chain_index',
    null,
    sourceSystemTempName,
  );
  const prefix = calculated.chained.slice(0, calculated.chained.length - String(calculated.index).length);

  const sourceSigs = [...(systemSignatures[sourceSystemUuid] || []), ...(systemSignatures[sourceSolarSystemId] || [])];
  const taken = Array.from(
    new Set(
      sourceSigs
        .filter(sig => sig.eve_id !== signature.eve_id)
        .map(sig => parseSignatureCustomInfo(sig.custom_info).bookmark_index)
        .filter((i): i is number => typeof i === 'number'),
    ),
  ).sort((a, b) => a - b);

  const tail = `${separator}${calculated.index}`;
  const letterPrefix =
    prefix !== '' && calculated.chainedLetters.endsWith(tail)
      ? calculated.chainedLetters.slice(0, calculated.chainedLetters.length - String(calculated.index).length)
      : undefined;

  return {
    prefix,
    suggested: typeof existingIndex === 'number' ? existingIndex : calculated.index,
    taken,
    letterPrefix,
    startAtZero: !!settings.bookmark_wormholes_start_at_zero,
  };
};

/**
 * The signature with the chosen chain number written in full: temp name and the stored
 * index, chain and letter chain. The auto-bookmarker then uses these as they are, instead
 * of working the parent chain out again (map data can shift right after a jump).
 */
export const withChainNumber = (signature: SystemSignature, prompt: ChainPrompt, value: string): SystemSignature => {
  const index = Number(value);
  const chained = `${prompt.prefix}${value}`;
  const info = {
    ...parseSignatureCustomInfo(signature.custom_info),
    bookmark_index: index,
    bookmark_index_chained: chained,
    bookmark_index_chained_letters:
      prompt.letterPrefix !== undefined ? `${prompt.letterPrefix}${value}` : numberToLetters(index, prompt.startAtZero),
  };
  return { ...signature, temporary_name: chained, custom_info: JSON.stringify(info) };
};
