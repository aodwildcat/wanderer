import { useMemo } from 'react';
import { WindowManager } from '@/hooks/Mapper/components/ui-kit/WindowManager';
import { DEFAULT_WIDGETS, WidgetsIds } from '@/hooks/Mapper/components/mapInterface/constants.tsx';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { useHiddenWidgets } from '@/hooks/Mapper/components/hpwhs/widgetAvailability/useHiddenWidgets'; // hpwhs fork

export const MapInterface = () => {
  const { windowsSettings, updateWidgetSettings } = useMapRootState();
  const hidden = useHiddenWidgets(); // hpwhs fork: widgets this server is not set up for

  const items = useMemo(() => {
    if (Object.keys(windowsSettings).length === 0) {
      return [];
    }

    return windowsSettings.windows
      .map(x => {
        const content = DEFAULT_WIDGETS.find(y => y.id === x.id)?.content;
        return {
          ...x,
          content: content!,
        };
      })
      .filter(x => windowsSettings.visible.some(j => x.id === j))
      .filter(x => !hidden.includes(x.id as WidgetsIds)); // hpwhs fork
  }, [windowsSettings, hidden]);

  return (
    <WindowManager
      windows={items}
      viewPort={windowsSettings.viewPort}
      dragSelector=".react-grid-dragHandleExample"
      onChange={updateWidgetSettings}
    />
  );
};
