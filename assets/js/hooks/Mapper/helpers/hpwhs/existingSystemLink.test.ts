import { handleAutoBookmark } from '@/hooks/Mapper/helpers/bookmarkFormatHelper';
import { SystemSignature } from '@/hooks/Mapper/types';
import { leadsToExistingSystem } from './existingSystemLink';

const c = (source: string, target: string) => ({ source, target });

describe('leadsToExistingSystem', () => {
  it('is false for a system just jumped into (only connection is from here)', () => {
    expect(leadsToExistingSystem([c('A', 'B'), c('B', 'C')], 'B', 'C')).toBe(false);
  });

  it('is false for a system with no connections yet', () => {
    expect(leadsToExistingSystem([c('A', 'B')], 'B', 'C')).toBe(false);
  });

  it('is true for the system you came from', () => {
    expect(leadsToExistingSystem([c('A', 'B')], 'B', 'A')).toBe(true);
  });

  it('is true for another system already on the map', () => {
    expect(leadsToExistingSystem([c('A', 'B'), c('A', 'D')], 'B', 'D')).toBe(true);
  });

  it('accepts numeric ids and missing input', () => {
    expect(leadsToExistingSystem([c('31000612', '30002094')], 30002094, 31000612)).toBe(true);
    expect(leadsToExistingSystem(null, 'B', 'A')).toBe(false);
    expect(leadsToExistingSystem([c('A', 'B')], 'B', null)).toBe(false);
  });
});

describe('handleAutoBookmark with a hole to a system already on the map', () => {
  const settings = { bookmark_auto_temp_name: 'chain_index' };
  const sig = {
    eve_id: 'ABC-123',
    group: 'Wormhole',
    custom_info: '{}',
    temporary_name: null,
  } as unknown as SystemSignature;
  const run = (leadsToExisting: boolean, s: object = settings) =>
    handleAutoBookmark(sig, s, {}, 'B', 'B', {}, null, 'A', 'A', [], '1', leadsToExisting);

  it('numbers a hole into a new system', async () => {
    const { updatedSignature } = await run(false);
    expect(updatedSignature.temporary_name).toBe('11');
  });

  it('gives no number and keeps the temp name empty', async () => {
    const { updatedSignature } = await run(true);
    expect(JSON.parse(updatedSignature.custom_info ?? '{}').bookmark_index).toBeUndefined();
    expect(updatedSignature.temporary_name).toBeNull();
  });

  it('uses the return hole symbol when one is set', async () => {
    const { updatedSignature } = await run(true, {
      ...settings,
      bookmark_return_hole_ignore: true,
      bookmark_return_hole_symbol: 'R',
    });
    expect(updatedSignature.temporary_name).toBe('R');
  });
});
