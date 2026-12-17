// hpwhs fork: a small button on each wormhole signature row that copies its bookmark name
// (your bookmark format from Map settings → Bookmarks, with the hole's index filled in).
import { MouseEvent, useCallback } from 'react';

import { getSystemClassGroup } from '@/hooks/Mapper/components/map/helpers/getSystemClassGroup';
import { copyToClipboard, formatBookmarkName } from '@/hooks/Mapper/helpers/bookmarkFormatHelper';
import { isLinkedReturnHole, pickBookmarkFormat } from '@/hooks/Mapper/helpers/hpwhs/returnBookmarkFormat';
import { parseSignatureCustomInfo } from '@/hooks/Mapper/helpers/parseSignatureCustomInfo';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { getSystemStaticInfo } from '@/hooks/Mapper/mapRootProvider/hooks/useLoadSystemStatic';
import { useToast } from '@/hooks/Mapper/ToastProvider.tsx';
import { SignatureGroup, SystemSignature } from '@/hooks/Mapper/types';
import { OutCommand } from '@/hooks/Mapper/types/mapHandlers';

type BookmarkSettings = {
  bookmark_name_format?: string;
  bookmark_return_name_format?: string;
  bookmark_wormholes_start_at_zero?: boolean;
  bookmark_custom_mapping?: Record<string, string>;
};

export const CopyBookmarkButton = ({ signature, systemId }: { signature: SystemSignature; systemId: string }) => {
  const {
    outCommand,
    data: { wormholesData, systemSignatures, systems },
  } = useMapRootState();
  const { show } = useToast();

  const handleClick = useCallback(
    async (e: MouseEvent) => {
      // don't select the row
      e.stopPropagation();
      e.preventDefault();

      const settings = await outCommand<{ user_settings?: BookmarkSettings } | undefined>({
        type: OutCommand.getUserSettings,
        data: null,
      })
        .then(res => res?.user_settings)
        .catch(() => null);

      // a return hole uses the Return Bookmark Name Format, when one is set
      const format = pickBookmarkFormat(settings, isLinkedReturnHole(signature));
      if (!format) {
        show({
          severity: 'warn',
          summary: 'No bookmark format',
          detail: 'Set one in Map settings → Bookmarks first.',
          life: 4000,
        });
        return;
      }

      const index = parseSignatureCustomInfo(signature.custom_info).bookmark_index;
      const destClass = signature.linked_system ? getSystemClassGroup(signature.linked_system.system_class) : null;
      const text = formatBookmarkName(
        format,
        signature,
        destClass,
        index ?? '',
        wormholesData,
        !!settings?.bookmark_wormholes_start_at_zero,
        settings?.bookmark_custom_mapping,
        systemSignatures,
        systemId,
        systemId,
        getSystemStaticInfo(systemId)?.statics,
        systems.find(s => s.id === `${systemId}`)?.temporary_name,
      );

      await copyToClipboard(text);
      show({ severity: 'success', summary: 'Bookmark copied', detail: text, life: 2500 });
    },
    [outCommand, show, signature, systemId, wormholesData, systemSignatures, systems],
  );

  if (signature.group !== SignatureGroup.Wormhole) return null;

  return (
    <button
      type="button"
      title="Copy bookmark name"
      onClick={handleClick}
      onPointerDown={e => e.stopPropagation()}
      className="pi pi-bookmark text-[11px] text-stone-400 hover:text-sky-300 w-full h-full flex items-center justify-center"
    />
  );
};
