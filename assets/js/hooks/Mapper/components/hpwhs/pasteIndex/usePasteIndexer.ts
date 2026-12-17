// hpwhs fork: numbers wormholes as they are pasted, when "Assign Index on wormhole paste" is on.
import { useCallback, useRef } from 'react';

import { assignPasteIndexes, PasteIndexSettings } from '@/hooks/Mapper/helpers/hpwhs/pasteIndex';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { SystemSignature } from '@/hooks/Mapper/types';
import { OutCommand } from '@/hooks/Mapper/types/mapHandlers';

export const usePasteIndexer = () => {
  const {
    outCommand,
    data: { systems, systemSignatures },
  } = useMapRootState();
  const ref = useRef({ outCommand, systems, systemSignatures });
  ref.current = { outCommand, systems, systemSignatures };

  return useCallback(
    async <T extends SystemSignature>(
      systemId: string,
      existing: SystemSignature[],
      lists: { added: T[]; updated: T[] },
    ): Promise<{ added: T[]; updated: T[] }> => {
      const { outCommand, systems, systemSignatures } = ref.current;
      // Read the settings fresh, so a change in Map settings counts straight away.
      const settings = await outCommand<{ user_settings?: PasteIndexSettings } | undefined>({
        type: OutCommand.getUserSettings,
        data: null,
      })
        .then(res => res?.user_settings)
        .catch(() => null);
      if (!settings?.index_on_paste) return lists;

      return assignPasteIndexes({
        ...lists,
        existing,
        settings,
        systemId,
        systemSignatures,
        systemTempName: systems.find(s => s.id === `${systemId}`)?.temporary_name,
      });
    },
    [],
  );
};
