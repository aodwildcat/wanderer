// hpwhs fork: "Return Bookmark Name Format", a second bookmark format used for return holes.
//
// A return hole here is a hole back into a system already on the map: one the target
// system has a hole linked back from (upstream's return-hole test), or one that got no
// number because it leads to a mapped system. Without a return format set, the normal
// format is used as before.
import { parseSignatureCustomInfo } from '@/hooks/Mapper/helpers/parseSignatureCustomInfo';
import { SystemSignature } from '@/hooks/Mapper/types';

type FormatSettings = {
  bookmark_name_format?: string;
  bookmark_return_name_format?: string;
};

/** The bookmark format to copy with: the return format for a return hole, when one is set. */
export const pickBookmarkFormat = (settings: FormatSettings | null | undefined, isReturn: boolean) =>
  (isReturn && settings?.bookmark_return_name_format) || settings?.bookmark_name_format || '';

/** True when the target system has a hole linked back to the current one. */
export const targetLinksBack = (
  systemSignatures: Record<string, SystemSignature[]>,
  targetSystemUuid: string | undefined,
  targetSolarSystemId: string | undefined,
  currentSolarSystemId: string,
) =>
  [
    ...(targetSystemUuid ? systemSignatures[targetSystemUuid] || [] : []),
    ...(targetSolarSystemId ? systemSignatures[targetSolarSystemId] || [] : []),
  ].some(sig => sig.linked_system?.solar_system_id?.toString() === `${currentSolarSystemId}`);

/** For a saved signature: linked to a system but holding no number, i.e. a return hole. */
export const isLinkedReturnHole = (signature: SystemSignature) =>
  !!signature.linked_system && typeof parseSignatureCustomInfo(signature.custom_info).bookmark_index !== 'number';
