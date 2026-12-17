// hpwhs fork: header button in the signatures panel that copies the selected system's
// return bookmark (the Return Bookmark Name Format), before the return hole is linked.
import { useCallback } from 'react';

import { getSystemClassGroup } from '@/hooks/Mapper/components/map/helpers/getSystemClassGroup';
import { WdImgButton } from '@/hooks/Mapper/components/ui-kit';
import { copyToClipboard, formatBookmarkName } from '@/hooks/Mapper/helpers/bookmarkFormatHelper';
import { findReturnBookmarkSource } from '@/hooks/Mapper/helpers/hpwhs/returnBookmark';
import { pickBookmarkFormat } from '@/hooks/Mapper/helpers/hpwhs/returnBookmarkFormat';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { getSystemStaticInfo } from '@/hooks/Mapper/mapRootProvider/hooks/useLoadSystemStatic';
import { useToast } from '@/hooks/Mapper/ToastProvider.tsx';
import { OutCommand } from '@/hooks/Mapper/types/mapHandlers';

type BookmarkSettings = {
  bookmark_name_format?: string;
  bookmark_return_name_format?: string;
  bookmark_wormholes_start_at_zero?: boolean;
  bookmark_custom_mapping?: Record<string, string>;
};

export const ReturnBookmarkButton = ({ systemId }: { systemId: string }) => {
  const {
    outCommand,
    data: { wormholesData, systemSignatures, systems, connections },
  } = useMapRootState();
  const { show } = useToast();

  const handleClick = useCallback(async () => {
    const settings = await outCommand<{ user_settings?: BookmarkSettings } | undefined>({
      type: OutCommand.getUserSettings,
      data: null,
    })
      .then(res => res?.user_settings)
      .catch(() => null);

    const format = pickBookmarkFormat(settings, true);
    if (!format) {
      show({
        severity: 'warn',
        summary: 'No bookmark format',
        detail: 'Set a Return Bookmark Name Format in Map settings → Bookmarks first.',
        life: 4000,
      });
      return;
    }

    const source = findReturnBookmarkSource(systemId, systems, connections, systemSignatures);
    if (!source) {
      show({
        severity: 'warn',
        summary: 'No return hole',
        detail: 'No system on the map leads into this one.',
        life: 4000,
      });
      return;
    }

    const text = formatBookmarkName(
      format,
      source.signature,
      getSystemClassGroup(source.parent.system_static_info?.system_class),
      '',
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
    show({ severity: 'success', summary: 'Return bookmark copied', detail: text || '(empty)', life: 2500 });
  }, [outCommand, show, systemId, systems, connections, systemSignatures, wormholesData]);

  return <WdImgButton className="pi pi-bookmark" tooltip={{ content: 'Copy return bookmark' }} onClick={handleClick} />;
};
