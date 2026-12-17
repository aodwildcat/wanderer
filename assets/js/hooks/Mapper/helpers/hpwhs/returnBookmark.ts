// hpwhs fork: the return bookmark for a system, before its return hole is scanned or linked.
//
// The return hole leads back to the system you came from (the "parent"). Before that hole
// is linked we don't know its signature, so the bookmark is built from what the map knows:
// the parent system (its class is the destination, its temp name the hole's temp name), the
// hole you came through (type, size, mass) and the connection's time and mass status.
// The signature ID and index are left empty.
import { parseSignatureCustomInfo } from '@/hooks/Mapper/helpers/parseSignatureCustomInfo';
import { SignatureGroup, SignatureKind, SystemSignature } from '@/hooks/Mapper/types';

type System = { id: string; temporary_name?: string | null; system_static_info?: { system_class?: number } };
type Connection = { source: string; target: string; time_status?: number; mass_status?: number };

export type ReturnBookmarkSource = {
  /** The system the return hole leads to. */
  parent: System;
  /** A stand-in for the return hole, for formatBookmarkName. */
  signature: SystemSignature;
};

const inserted = (s: SystemSignature) => (s.inserted_at ? new Date(s.inserted_at).getTime() : Infinity);

/** Where the return hole of systemId leads, and a stand-in signature for it; null if unknown. */
export const findReturnBookmarkSource = (
  systemId: string,
  systems: System[],
  connections: Connection[],
  systemSignatures: Record<string, SystemSignature[]>,
): ReturnBookmarkSource | null => {
  const here = `${systemId}`;

  // Holes in other systems that lead here; numbered ones are forward holes, the oldest is
  // the one the chain came through. (Unnumbered ones may be other systems' return holes.)
  const into = Object.entries(systemSignatures)
    .filter(([sysId]) => sysId !== here)
    .flatMap(([sysId, sigs]) =>
      sigs
        .filter(s => s.linked_system?.solar_system_id?.toString() === here)
        .map(sig => ({ sysId, sig, numbered: parseSignatureCustomInfo(sig.custom_info).bookmark_index != null })),
    )
    .sort((a, b) => Number(b.numbered) - Number(a.numbered) || inserted(a.sig) - inserted(b.sig));

  const viaConnection = connections.find(c => c.target === here && c.source !== here)?.source;
  const parentId = into.find(x => x.numbered)?.sysId ?? viaConnection ?? into[0]?.sysId;
  if (!parentId) return null;

  const parent = systems.find(s => s.id === parentId);
  if (!parent) return null;

  const forward = into.find(x => x.sysId === parentId)?.sig;
  const connection = connections.find(
    c => (c.source === parentId && c.target === here) || (c.source === here && c.target === parentId),
  );

  const forwardInfo = parseSignatureCustomInfo(forward?.custom_info);
  const info = {
    ...forwardInfo,
    time_status: connection?.time_status ?? forwardInfo.time_status,
    mass_status: connection?.mass_status ?? forwardInfo.mass_status,
    bookmark_index: undefined,
    bookmark_index_chained: '',
    bookmark_index_chained_letters: '',
  };

  return {
    parent,
    signature: {
      eve_id: '',
      name: '',
      kind: SignatureKind.CosmicSignature,
      group: SignatureGroup.Wormhole,
      type: forward?.type ?? '',
      temporary_name: parent.temporary_name ?? '',
      description: '',
      custom_info: JSON.stringify(info),
    } as SystemSignature,
  };
};
