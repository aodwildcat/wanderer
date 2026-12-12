// hpwhs fork: Ctrl+Z on the map brings back the last deleted systems or connection
// (idea and approach from z4nr34l's fork). Restores go through the map's paste path,
// so systems come back where they were with their name, description, labels, status,
// tag and temp name, and connections with their size, mass and time status.
import { useCallback } from 'react';

import { MAP_ROOT_ID } from '@/hooks/Mapper/components/map/Map.tsx';
import { useMapEventListener } from '@/hooks/Mapper/events';
import { useHotkey } from '@/hooks/Mapper/hooks/useHotkey';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { useToast } from '@/hooks/Mapper/ToastProvider.tsx';
import { Commands, OutCommand } from '@/hooks/Mapper/types/mapHandlers.ts';
import { clearUndoStack, popUndoEntry, toPastePayload } from './undoStack';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const UndoDeletes = () => {
  const { outCommand } = useMapRootState();
  const { show } = useToast();

  // A fresh map load (or opening another map) starts a fresh history.
  useMapEventListener(event => {
    if (event.name === Commands.init) clearUndoStack();
  });

  const undo = useCallback(async () => {
    const entry = popUndoEntry();
    if (!entry) {
      show({ severity: 'info', summary: 'Undo', detail: 'Nothing to undo.', life: 2000 });
      return;
    }

    await outCommand({ type: OutCommand.manualPasteSystemsAndConnections, data: toPastePayload(entry) });

    const parts = [
      entry.systems.length ? plural(entry.systems.length, 'system') : '',
      entry.connections.length ? plural(entry.connections.length, 'connection') : '',
    ].filter(Boolean);
    show({ severity: 'success', summary: 'Undo', detail: `Restored ${parts.join(' and ')}.`, life: 3000 });
  }, [outCommand, show]);

  useHotkey(true, ['z', 'Z'], (event: KeyboardEvent) => {
    // Not if the signatures panel's own undo took this key press, and not inside another
    // panel (focus on the page itself, e.g. after a right-click menu, counts as the map).
    if (event.defaultPrevented) return false;
    if (event.shiftKey) return false; // leave Ctrl+Shift+Z alone
    const panel = (event.target as HTMLElement)?.closest?.('[data-window-id]');
    if (panel && panel.getAttribute('data-window-id') !== MAP_ROOT_ID) return false;

    event.stopPropagation();
    void undo();
  });

  return null;
};
