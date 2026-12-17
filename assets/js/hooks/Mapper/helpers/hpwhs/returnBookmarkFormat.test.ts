import { handleAutoBookmark } from '@/hooks/Mapper/helpers/bookmarkFormatHelper';
import { SystemSignature } from '@/hooks/Mapper/types';
import { isLinkedReturnHole, pickBookmarkFormat, targetLinksBack } from './returnBookmarkFormat';

const sig = (eve_id: string, extra: Partial<SystemSignature> = {}) =>
  ({ eve_id, group: 'Wormhole', kind: 'Cosmic Signature', name: '', ...extra }) as unknown as SystemSignature;
const linkedTo = (id: number) => ({ solar_system_id: id }) as SystemSignature['linked_system'];

describe('return bookmark format', () => {
  it('picks the return format only for return holes, and only when set', () => {
    const both = { bookmark_name_format: 'N', bookmark_return_name_format: 'R' };
    expect(pickBookmarkFormat(both, true)).toBe('R');
    expect(pickBookmarkFormat(both, false)).toBe('N');
    expect(pickBookmarkFormat({ bookmark_name_format: 'N' }, true)).toBe('N');
    expect(pickBookmarkFormat(null, true)).toBe('');
  });

  it('spots a target that links back, and a linked hole without a number', () => {
    expect(targetLinksBack({ A: [sig('X', { linked_system: linkedTo(2) })] }, 'A', 'A', '2')).toBe(true);
    expect(targetLinksBack({ A: [sig('X', { linked_system: linkedTo(3) })] }, 'A', 'A', '2')).toBe(false);
    expect(isLinkedReturnHole(sig('X', { linked_system: linkedTo(1) }))).toBe(true);
    expect(
      isLinkedReturnHole(sig('X', { linked_system: linkedTo(1), custom_info: JSON.stringify({ bookmark_index: 2 }) })),
    ).toBe(false);
    expect(isLinkedReturnHole(sig('X'))).toBe(false);
  });

  it('copies a return hole with the return format', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const settings = { bookmark_name_format: 'OUT {sig}', bookmark_return_name_format: 'BACK {sig}' };
    const run = (leadsToExisting: boolean) =>
      handleAutoBookmark(sig('RET-111'), settings, {}, 'B', 'B', {}, null, 'A', 'A', [], '1', leadsToExisting);

    await run(true);
    expect(writeText).toHaveBeenLastCalledWith('BACK RET-111');
    await run(false);
    expect(writeText).toHaveBeenLastCalledWith('OUT RET-111');
  });
});
