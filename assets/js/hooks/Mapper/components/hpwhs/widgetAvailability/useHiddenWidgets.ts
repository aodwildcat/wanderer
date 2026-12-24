// hpwhs fork: widgets that need something this server may not have are hidden when it is
// missing. The Skyhooks widget needs a bridge (HPWHS_SKYHOOKS_URL and _TOKEN); servers
// running the fork without one never see it, in the Widgets list, on the map or on phones.
// The server is asked once per page load; until it answers, those widgets stay hidden.
import { useEffect, useState } from 'react';

import { WidgetsIds } from '@/hooks/Mapper/components/mapInterface/constants.tsx';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { OutCommand } from '@/hooks/Mapper/types';

const NEEDS_SETUP: WidgetsIds[] = [WidgetsIds.skyhooks];

let known: WidgetsIds[] | null = null;
let asking: Promise<WidgetsIds[]> | null = null;

export const hiddenWidgetsFor = (skyhooksConfigured: boolean): WidgetsIds[] =>
  skyhooksConfigured ? [] : [WidgetsIds.skyhooks];

export const useHiddenWidgets = (): WidgetsIds[] => {
  const { outCommand } = useMapRootState();
  const [hidden, setHidden] = useState<WidgetsIds[]>(known ?? NEEDS_SETUP);

  useEffect(() => {
    if (known) return;
    if (!asking) {
      asking = outCommand<{ configured?: boolean }>({ type: 'hpwhs_skyhooks' as OutCommand, data: { status: true } })
        .then(reply => (known = hiddenWidgetsFor(reply?.configured === true)))
        .catch(() => {
          asking = null; // ask again next time; keep them hidden meanwhile
          return NEEDS_SETUP;
        });
    }
    let live = true;
    asking.then(list => live && setHidden(list));
    return () => {
      live = false;
    };
  }, [outCommand]);

  return hidden;
};
