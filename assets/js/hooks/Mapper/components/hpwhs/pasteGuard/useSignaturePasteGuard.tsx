// hpwhs fork: wraps the signatures panel's paste so a scan pasted into a system your
// character isn't in asks first (from Calmingstorm's fork).
import { useCallback, useMemo, useState } from 'react';

import { parseSignatures } from '@/hooks/Mapper/helpers';
import {
  getSignaturePasteLocationWarning,
  SignaturePasteLocationWarning,
} from '@/hooks/Mapper/helpers/hpwhs/signaturePasteGuard';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { SignatureKind } from '@/hooks/Mapper/types';
import { SignaturePasteLocationDialog } from './SignaturePasteLocationDialog';

const SIGNATURE_KINDS = new Set<string>(Object.values(SignatureKind));

export const useSignaturePasteGuard = (
  systemId: string | undefined,
  handlePaste: (clipboardString: string) => unknown,
  settings: Record<string, unknown>,
) => {
  const {
    data: { characters, followingCharacterEveId, mainCharacterEveId, systems, userCharacters },
  } = useMapRootState();
  const [pending, setPending] = useState<{ text: string; warning: SignaturePasteLocationWarning } | null>(null);

  const warning = useMemo(
    () =>
      getSignaturePasteLocationWarning({
        characters,
        followingCharacterEveId,
        mainCharacterEveId,
        selectedMapSystemId: systemId,
        systems,
        userCharacters,
      }),
    [characters, followingCharacterEveId, mainCharacterEveId, systemId, systems, userCharacters],
  );

  const guardedPaste = useCallback(
    (text: string) => {
      // Only a real scan is worth a warning; anything else goes through as before.
      const isScan =
        parseSignatures(
          text,
          Object.keys(settings).filter(k => SIGNATURE_KINDS.has(k)),
        ).length > 0;
      if (isScan && warning) {
        setPending({ text, warning });
        return;
      }
      void handlePaste(text);
    },
    [handlePaste, settings, warning],
  );

  const confirm = useCallback(() => {
    // Only if the panel is still on the system the warning was about.
    if (pending && `${systemId}` === pending.warning.selectedMapSystemId) void handlePaste(pending.text);
    setPending(null);
  }, [handlePaste, pending, systemId]);

  const cancel = useCallback(() => setPending(null), []);

  const dialog = pending ? (
    <SignaturePasteLocationDialog warning={pending.warning} onCancel={cancel} onConfirm={confirm} />
  ) : null;

  return { guardedPaste, dialog };
};
