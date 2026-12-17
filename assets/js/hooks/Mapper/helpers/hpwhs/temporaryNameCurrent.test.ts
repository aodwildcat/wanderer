import { formatBookmarkName, handleAutoBookmark } from '@/hooks/Mapper/helpers/bookmarkFormatHelper';
import { SystemSignature } from '@/hooks/Mapper/types';

const sig = { eve_id: 'ABC-123', group: 'Wormhole', temporary_name: '124' } as unknown as SystemSignature;
const format = (f: string, current?: string | null) =>
  formatBookmarkName(f, sig, null, 4, {}, false, {}, {}, 'B', 'B', [], current);

describe('{temporary_name_current}', () => {
  it("uses the temp name of the signature's own system", () => {
    expect(format('{temporary_name_current} > {temporary_name}', '12')).toBe('12 > 124');
  });

  it('is empty when the system has no temp name', () => {
    expect(format('{temporary_name_current} {sig}', null)).toBe('ABC-123');
  });

  it('is filled in when a bookmark is auto-copied', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    await handleAutoBookmark(
      sig,
      { bookmark_name_format: 'from {temporary_name_current}' },
      {},
      'B',
      'B',
      {},
      null,
      'C',
      'C',
      [],
      '12',
    );
    expect(writeText).toHaveBeenLastCalledWith('from 12');
  });
});
