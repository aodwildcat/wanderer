// hpwhs fork: keeps every system's scan info up to date for the map's scan-age tabs.
// Fetches on load, again shortly after any signature change, and every few minutes;
// moves the clock on every minute so the ages count up in between.
import { useEffect, useRef } from 'react';

import { useMapEventListener } from '@/hooks/Mapper/events';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { Commands, OutCommand } from '@/hooks/Mapper/types/mapHandlers.ts';
import { setScanInfo, SystemScanInfo, tickScanInfo } from './scanInfoStore';

const REFETCH_AFTER_CHANGE_MS = 1500;
const REFETCH_EVERY_MS = 5 * 60 * 1000;
const TICK_EVERY_MS = 60 * 1000;
const RETRY_WHILE_LOADING_MS = 2000;
const MAX_LOADING_RETRIES = 60;

export const ScanInfoLoader = () => {
  const { outCommand } = useMapRootState();
  const ref = useRef({ outCommand });
  ref.current = { outCommand };
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retries = useRef(0);

  const fetchNow = useRef(async () => {
    try {
      const res = await ref.current.outCommand<{ loaded?: boolean; systems?: Record<string, SystemScanInfo> }>({
        type: 'hpwhs_scan_info' as OutCommand,
        data: null,
      });
      // The server answers loaded: false until the map has finished loading; ask again shortly.
      if (res?.loaded === false) {
        if (retries.current++ < MAX_LOADING_RETRIES) fetchSoon(RETRY_WHILE_LOADING_MS);
        return;
      }
      retries.current = 0;
      if (res?.systems) setScanInfo(res.systems);
    } catch (e) {
      console.warn('hpwhs: scan info fetch failed', e);
    }
  }).current;

  function fetchSoon(delay = REFETCH_AFTER_CHANGE_MS) {
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(() => {
      pending.current = null;
      void fetchNow();
    }, delay);
  }

  useEffect(() => {
    void fetchNow();
    const refetch = setInterval(() => void fetchNow(), REFETCH_EVERY_MS);
    const tick = setInterval(tickScanInfo, TICK_EVERY_MS);
    return () => {
      clearInterval(refetch);
      clearInterval(tick);
      if (pending.current) clearTimeout(pending.current);
    };
  }, [fetchNow]);

  useMapEventListener(event => {
    if (
      event.name === Commands.signaturesUpdated ||
      event.name === Commands.addSystems ||
      event.name === Commands.removeSystems ||
      event.name === Commands.init
    ) {
      fetchSoon();
    }
  });

  return null;
};
