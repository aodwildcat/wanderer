import { Dialog } from 'primereact/dialog';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useSystemInfo } from '@/hooks/Mapper/components/hooks';
import {
  SOLAR_SYSTEM_CLASS_IDS,
  SOLAR_SYSTEM_CLASSES_TO_CLASS_GROUPS,
  WORMHOLES_ADDITIONAL_INFO_BY_SHORT_NAME,
} from '@/hooks/Mapper/components/map/constants.ts';
import { SystemSignaturesContent } from '@/hooks/Mapper/components/mapInterface/widgets/SystemSignatures/SystemSignaturesContent';
import { MULTI_DEST_WHS, ALL_DEST_TYPES_MAP, DEST_TYPES_MAP_MAP } from '@/hooks/Mapper/constants.ts';
import { SETTINGS_KEYS, SignatureSettingsType } from '@/hooks/Mapper/constants/signatures';
import { getSystemClassGroup } from '@/hooks/Mapper/components/map/helpers/getSystemClassGroup.ts';
import { parseSignatureCustomInfo } from '@/hooks/Mapper/helpers/parseSignatureCustomInfo';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { CommandLinkSignatureToSystem, SignatureGroup, SystemSignature } from '@/hooks/Mapper/types';
import { OutCommand } from '@/hooks/Mapper/types/mapHandlers.ts';
import { useSystemSignaturesData } from '../../widgets/SystemSignatures/hooks/useSystemSignaturesData';
import { useLinkSignature } from './hooks/useLinkSignature';
import { ChainIndexDialog } from './hpwhs/ChainIndexDialog';
import { ChainPrompt, getChainPrompt, withChainNumber } from './hpwhs/chainIndexPrompt';
import { leadsToExistingSystem } from '@/hooks/Mapper/helpers/hpwhs/existingSystemLink';

const MULTI_DEST_TYPES = MULTI_DEST_WHS.map((type: string) => WORMHOLES_ADDITIONAL_INFO_BY_SHORT_NAME[type].shortName);

interface SystemLinkSignatureDialogProps {
  data: CommandLinkSignatureToSystem;
  setVisible: (visible: boolean) => void;
}

export const LINK_SIGNATURE_SETTINGS: SignatureSettingsType = {
  [SETTINGS_KEYS.COSMIC_SIGNATURE]: true,
  [SETTINGS_KEYS.WORMHOLE]: true,
  [SETTINGS_KEYS.SHOW_DESCRIPTION_COLUMN]: true,
};

// Extend the SignatureCustomInfo type to include destType
interface ExtendedSignatureCustomInfo {
  destType?: string;
  isEOL?: boolean;
  [key: string]: unknown;
}

export const SystemLinkSignatureDialog = ({ data, setVisible }: SystemLinkSignatureDialogProps) => {
  const {
    outCommand,
    data: { wormholes, systemSignatures, systems, connections },
  } = useMapRootState();
  // hpwhs fork: the hole waiting for its chain number
  const [pendingChain, setPendingChain] = useState<{ signature: SystemSignature; prompt: ChainPrompt } | null>(null);

  // Get system info for the target system
  const { staticInfo: targetSystemInfo, dynamicInfo: targetSystemDynamicInfo } = useSystemInfo({
    systemId: `${data.solar_system_target}`,
  });

  // Get the system class group for the target system
  const targetSystemClassGroup = useMemo(() => {
    if (!targetSystemInfo) return null;
    return getSystemClassGroup(targetSystemInfo.system_class);
  }, [targetSystemInfo]);

  const handleHide = useCallback(() => {
    setVisible(false);
  }, [setVisible]);

  const filterSignature = useCallback(
    (signature: SystemSignature) => {
      if (signature.group !== SignatureGroup.Wormhole || !targetSystemClassGroup) {
        return true;
      }

      if (!signature.type) {
        return true;
      }

      if (MULTI_DEST_TYPES.includes(signature.type)) {
        // Parse the custom info to see if the user has specified what class
        // this wormhole leads to
        const customInfo = parseSignatureCustomInfo(signature.custom_info) as ExtendedSignatureCustomInfo;

        // If the user has specified a destType for this wormhole
        if (customInfo.destType) {
          // Get the destination type information
          const destinationInfo = DEST_TYPES_MAP_MAP[signature.type][customInfo.destType];

          if (destinationInfo) {
            // Check if the destType matches our target system class
            const isDestMatch = destinationInfo.value.includes(targetSystemClassGroup);
            return isDestMatch;
          }
        }
      }

      // Find the wormhole data for this signature type
      const wormholeData = wormholes.find(wh => wh.name === signature.type);
      if (!wormholeData) {
        return true; // If we don't know the destination, don't filter it out
      }

      // Get the destination system classes from the wormhole data
      const destinationClass = wormholeData.dest;

      // If destinationClass is null, then it's K162 and allow, else
      // check if any of the destination classes matches the target system class
      const isMatch = destinationClass == null || destinationClass.includes(targetSystemClassGroup);
      return isMatch;
    },
    [targetSystemClassGroup, wormholes],
  );

  const { signatures } = useSystemSignaturesData({
    systemId: `${data.solar_system_source}`,
    settings: LINK_SIGNATURE_SETTINGS,
  });

  const { handleLinkSignature, userSettings } = useLinkSignature({ data, targetSystemClassGroup });

  const handleSelect = useCallback(
    async (signature: SystemSignature) => {
      if (!signature) {
        return;
      }

      // hpwhs fork: in numeric chain mode, ask for the hole's chain number first.
      // Settings load when the dialog opens; if they haven't arrived yet, fetch them now.
      const settings =
        userSettings ??
        (await outCommand<{ user_settings?: unknown } | undefined>({ type: OutCommand.getUserSettings, data: null })
          .then(res => res?.user_settings)
          .catch(() => null));
      // Match on id: system updates from the server can arrive without static info
      const source = systems.find(s => s.id === `${data.solar_system_source}`);
      const target = systems.find(s => s.id === `${data.solar_system_target}`);
      // hpwhs fork: no number to ask for when the hole leads to a system already on the map
      const toExisting = leadsToExistingSystem(connections, data.solar_system_source, data.solar_system_target);
      const prompt = toExisting
        ? null
        : getChainPrompt({
            signature,
            settings: settings as Parameters<typeof getChainPrompt>[0]['settings'],
            systemSignatures,
            sourceSystemUuid: source?.id || `${data.solar_system_source}`,
            sourceSolarSystemId: `${data.solar_system_source}`,
            sourceSystemTempName: source?.temporary_name,
            targetSystemUuid: target?.id,
            targetSolarSystemId: data.solar_system_target?.toString(),
          });
      if (prompt) {
        setPendingChain({ signature, prompt });
        return;
      }

      await handleLinkSignature(signature);

      setVisible(false);
    },
    [handleLinkSignature, setVisible, systems, systemSignatures, userSettings, data, outCommand, connections],
  );

  // hpwhs fork: link with the chosen chain number as the hole's temp name
  const handleChainConfirm = useCallback(
    async (value: string) => {
      if (!pendingChain) return;
      await handleLinkSignature(withChainNumber(pendingChain.signature, pendingChain.prompt, value), true);
      setPendingChain(null);
      setVisible(false);
    },
    [pendingChain, handleLinkSignature, setVisible],
  );

  useEffect(() => {
    if (!targetSystemDynamicInfo) {
      handleHide();
    }
  }, [targetSystemDynamicInfo]);

  return (
    <Dialog
      header="Select signature to link"
      visible
      draggable={true}
      style={{ width: '500px' }}
      onHide={handleHide}
      contentClassName="!p-0"
    >
      <SystemSignaturesContent
        systemId={`${data.solar_system_source}`}
        signatures={signatures}
        hasUnsupportedLanguage={false}
        settings={LINK_SIGNATURE_SETTINGS}
        hideLinkedSignatures
        selectable
        onSelect={handleSelect}
        filterSignature={filterSignature}
      />
      {pendingChain && (
        <ChainIndexDialog
          prompt={pendingChain.prompt}
          signatureId={pendingChain.signature.eve_id}
          onConfirm={handleChainConfirm}
          onCancel={() => setPendingChain(null)}
        />
      )}
    </Dialog>
  );
};
