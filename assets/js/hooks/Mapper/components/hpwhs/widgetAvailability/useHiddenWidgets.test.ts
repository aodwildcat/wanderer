import { WidgetsIds } from '@/hooks/Mapper/components/mapInterface/constants.tsx';
import { hiddenWidgetsFor } from './useHiddenWidgets';

jest.mock('@/hooks/Mapper/mapRootProvider', () => ({ useMapRootState: () => ({}) }));
jest.mock('@/hooks/Mapper/components/mapInterface/constants.tsx', () => ({
  WidgetsIds: { skyhooks: 'hpwhsSkyhooks' },
}));

describe('hiddenWidgetsFor', () => {
  it('hides Skyhooks when the server has no bridge', () => {
    expect(hiddenWidgetsFor(false)).toEqual([WidgetsIds.skyhooks]);
  });
  it('shows everything when it has one', () => {
    expect(hiddenWidgetsFor(true)).toEqual([]);
  });
});
