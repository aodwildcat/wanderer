import { useCallback, useEffect, useRef, useState } from 'react';

import { handleAutoBookmark, numberToLetters } from '@/hooks/Mapper/helpers/bookmarkFormatHelper.ts';
import { leadsToExistingSystem } from '@/hooks/Mapper/helpers/hpwhs/existingSystemLink';
import { parseSignatureCustomInfo } from '@/hooks/Mapper/helpers/parseSignatureCustomInfo';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { getSystemStaticInfo } from '@/hooks/Mapper/mapRootProvider/hooks/useLoadSystemStatic';
import { CommandLinkSignatureToSystem, SignatureGroup, SystemSignature } from '@/hooks/Mapper/types';
import { OutCommand } from '@/hooks/Mapper/types/mapHandlers.ts';
import { LabelsManager } from '@/hooks/Mapper/utils/labelsManager.ts';

export interface UseLinkSignatureProps {
  data: CommandLinkSignatureToSystem;
  targetSystemClassGroup: string | null;
}

export const useLinkSignature = ({ data, targetSystemClassGroup }: UseLinkSignatureProps) => {
  const {
    outCommand,
    data: { systemSignatures, systems, wormholesData, connections },
  } = useMapRootState();

  const ref = useRef({ outCommand });
  ref.current = { outCommand };

  const [userSettings, setUserSettings] = useState<any>(null);

  useEffect(() => {
    outCommand({ type: OutCommand.getUserSettings, data: null })
      .then((res: any) => setUserSettings(res?.user_settings))
      .catch((e: any) => console.warn('Failed to fetch user settings', e));
  }, [outCommand]);

  const handleLinkSignature = useCallback(
    // hpwhs fork: forceUpdate saves the hole even when the auto-bookmarker changed nothing
    // (the chain number prompt has already filled its numbers in)
    async (signature: SystemSignature, forceUpdate = false) => {
      const { outCommand } = ref.current;

      // hpwhs fork: match on id too; system updates from the server can arrive without static info
      const sourceSystem = systems.find(
        (s: any) =>
          s.id === `${data.solar_system_source}` || s.system_static_info?.solar_system_id === data.solar_system_source,
      );
      const systemUuid = sourceSystem?.id || data.solar_system_source.toString();

      const targetSystem = systems.find(
        (s: any) =>
          s.id === `${data.solar_system_target}` || s.system_static_info?.solar_system_id === data.solar_system_target,
      );
      const targetSystemUuid = targetSystem?.id;
      const targetSolarSystemIdStr = data.solar_system_target?.toString();

      const signatureToLink = { ...signature, group: SignatureGroup.Wormhole };

      const { updatedSignature, shouldUpdate } = await handleAutoBookmark(
        signatureToLink,
        userSettings,
        systemSignatures,
        systemUuid,
        data.solar_system_source.toString(),
        wormholesData,
        targetSystemClassGroup,
        targetSystemUuid,
        targetSolarSystemIdStr,
        getSystemStaticInfo(data.solar_system_source)?.statics,
        sourceSystem?.temporary_name, // hpwhs fork: chain from temp name, not tag
        leadsToExistingSystem(connections, data.solar_system_source, data.solar_system_target), // hpwhs fork
      );

      if (shouldUpdate || forceUpdate) {
        await outCommand({
          type: OutCommand.updateSignatures,
          data: {
            system_id: `${data.solar_system_source}`,
            added: [], // hpwhs fork: the server ignores update_signatures without "added"
            updated: [updatedSignature],
            removed: [],
            deleteTimeout: 0,
          },
        });
      }

      await outCommand({
        type: OutCommand.linkSignatureToSystem,
        data: {
          ...data,
          signature_eve_id: signature.eve_id,
        },
      });

      const systemAutoTag = userSettings?.system_auto_tag;
      const systemCustomLabelName = userSettings?.system_custom_label_name;

      if (systemAutoTag || systemCustomLabelName) {
        const info = parseSignatureCustomInfo(updatedSignature.custom_info);

        if (info.bookmark_index !== undefined) {
          const bIndex = info.bookmark_index;
          const startAtZero = userSettings?.bookmark_wormholes_start_at_zero;
          const letter = numberToLetters(bIndex, startAtZero);

          if (targetSystem) {
            if (systemAutoTag) {
              let tagValue = '';
              switch (systemAutoTag) {
                case 'index':
                  tagValue = bIndex.toString();
                  break;
                case 'chain_index':
                  tagValue = (info.bookmark_index_chained as string) || bIndex.toString();
                  break;
                case 'index_letter':
                  tagValue = letter;
                  break;
                case 'chain_index_letters':
                  tagValue = (info.bookmark_index_chained_letters as string) || letter;
                  break;
              }

              if (tagValue) {
                await outCommand({
                  type: OutCommand.updateSystemTag,
                  data: {
                    system_id: targetSystem.id,
                    value: tagValue,
                  },
                });
              }
            }

            if (systemCustomLabelName) {
              let labelValue = '';
              switch (systemCustomLabelName) {
                case 'index':
                  labelValue = bIndex.toString();
                  break;
                case 'index_letter':
                  labelValue = letter;
                  break;
                case 'chain_index':
                  labelValue = (info.bookmark_index_chained as string) || bIndex.toString();
                  break;
                case 'chain_index_letters':
                  labelValue = (info.bookmark_index_chained_letters as string) || letter;
                  break;
              }

              if (labelValue) {
                const outLabel = new LabelsManager(targetSystem.labels ?? '');
                outLabel.updateCustomLabel(labelValue);

                await outCommand({
                  type: OutCommand.updateSystemLabels,
                  data: {
                    system_id: targetSystem.id,
                    value: outLabel.toString(),
                  },
                });
              }
            }
          }
        }
      }
    },
    [data, userSettings, targetSystemClassGroup, systemSignatures, systems, wormholesData, connections],
  );

  return { handleLinkSignature, userSettings }; // hpwhs fork: settings for the chain number prompt
};
