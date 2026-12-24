// hpwhs fork: on phones the floating panels are replaced by one bottom sheet. It slides
// up when you tap a system (on Signatures), has tabs for your other panels, and goes
// away when you tap the empty map or the X, so the map gets the whole screen otherwise.
// It sits between the left menu bar and the right toolbar (each 3.5rem wide).
import clsx from 'clsx';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  DEFAULT_WIDGETS,
  WIDGETS_CHECKBOXES_PROPS,
  WidgetsIds,
} from '@/hooks/Mapper/components/mapInterface/constants.tsx';
import { isTap, phoneTabs, SIGNATURES_TAB, tapTarget } from '@/hooks/Mapper/helpers/hpwhs/mobileLayout';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { useHiddenWidgets } from '@/hooks/Mapper/components/hpwhs/widgetAvailability/useHiddenWidgets';

const LABELS: Record<string, string> = Object.fromEntries(WIDGETS_CHECKBOXES_PROPS.map(w => [w.id, w.label]));

export const MobileWidgetSheet = () => {
  const { windowsSettings } = useMapRootState();
  const hidden = useHiddenWidgets();
  const [open, setOpen] = useState(false);
  const [tall, setTall] = useState(false);
  const [tab, setTab] = useState(SIGNATURES_TAB);

  const tabs = useMemo(
    () =>
      phoneTabs(
        DEFAULT_WIDGETS.map(w => `${w.id}`),
        (windowsSettings?.visible ?? []).filter(id => !hidden.includes(id as WidgetsIds)).map(id => `${id}`),
      ),
    [windowsSettings, hidden],
  );

  // Taps on the map: a system opens the sheet, the empty map closes it. Drags (panning,
  // moving systems) and long presses are ignored.
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      down.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    };
    const onUp = (e: PointerEvent) => {
      const start = down.current;
      down.current = null;
      if (!start || !isTap(e.clientX - start.x, e.clientY - start.y, Date.now() - start.t)) return;

      const target = tapTarget(e.target as Element | null);
      if (target === 'system') {
        setOpen(wasOpen => {
          if (!wasOpen) {
            setTab(SIGNATURES_TAB);
            setTall(false);
          }
          return true;
        });
      } else if (target === 'map') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUp, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
    };
  }, []);

  if (!open) return null;

  const current = tabs.includes(tab) ? tab : SIGNATURES_TAB;
  const widget = DEFAULT_WIDGETS.find(w => `${w.id}` === current);

  return (
    <div
      className={clsx(
        'fixed left-14 right-14 bottom-0 z-[40] flex flex-col pointer-events-auto',
        'bg-stone-950/95 border-t border-stone-700 shadow-[0_-4px_16px_rgba(0,0,0,0.6)]',
        tall ? 'h-[85vh]' : 'h-[45vh]',
      )}
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex items-center gap-1 px-1 py-1 border-b border-stone-800">
        <div className="flex-1 flex gap-1 overflow-x-auto">
          {tabs.map(id => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={clsx(
                'shrink-0 px-3 py-2 rounded text-xs whitespace-nowrap',
                id === current ? 'bg-sky-800 text-white' : 'bg-stone-800 text-stone-300',
              )}
            >
              {LABELS[id] ?? id}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label={tall ? 'Make smaller' : 'Make taller'}
          onClick={() => setTall(t => !t)}
          className={clsx('shrink-0 w-9 h-9 text-stone-300 pi', tall ? 'pi-chevron-down' : 'pi-chevron-up')}
        />
        <button
          type="button"
          aria-label="Close"
          onClick={() => setOpen(false)}
          className="shrink-0 w-9 h-9 text-stone-300 pi pi-times"
        />
      </div>
      <div className="flex-1 min-h-0 relative overflow-hidden">
        {widget && <div className="absolute inset-0 flex flex-col">{widget.content(widget)}</div>}
      </div>
    </div>
  );
};
