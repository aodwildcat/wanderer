import { OutCommand } from '@/hooks/Mapper/types/mapHandlers.ts';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { pushUndoEntry, snapshotSystems } from '@/hooks/Mapper/components/hpwhs/undoDeletes/undoStack';

export const useDeleteSystems = () => {
  const {
    outCommand,
    data: { systems, connections },
  } = useMapRootState();

  const deleteSystems = (systemIds: string[]) => {
    if (!systemIds || !systemIds.length) {
      return;
    }

    // hpwhs fork: remember what goes, so Ctrl+Z can bring it back
    pushUndoEntry(snapshotSystems(systemIds, systems, connections));

    outCommand({ type: OutCommand.deleteSystems, data: systemIds });
  };

  return {
    deleteSystems,
  };
};
