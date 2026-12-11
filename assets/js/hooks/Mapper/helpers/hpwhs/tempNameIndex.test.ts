import { handleAutoBookmark } from '../bookmarkFormatHelper';
import { parseSignatureCustomInfo } from '../parseSignatureCustomInfo';
import { indexFromTempName, tempNameDiffersFromIndex } from './tempNameIndex';
import { SignatureGroup, SignatureKind, SystemSignature } from '@/hooks/Mapper/types';

const sig = (eve_id: string, temporary_name?: string, custom_info?: string): SystemSignature => ({
  eve_id,
  temporary_name,
  custom_info,
  kind: SignatureKind.CosmicSignature,
  group: SignatureGroup.Wormhole,
  name: '',
  type: '',
});

const run = (
  signature: SystemSignature,
  others: SystemSignature[] = [],
  settings: Record<string, unknown> = { bookmark_auto_temp_name: 'index' },
  tag: string | null = null,
) =>
  handleAutoBookmark(
    signature,
    settings,
    { current: others },
    'current',
    '31000011',
    {},
    null,
    undefined,
    undefined,
    undefined,
    tag,
  );

const indexOf = (s: SystemSignature) => parseSignatureCustomInfo(s.custom_info).bookmark_index;

describe('indexFromTempName', () => {
  it('reads plain numbers', () => {
    expect(indexFromTempName('1', 'index')).toBe(1);
    expect(indexFromTempName(' 7 ', '')).toBe(7);
    expect(indexFromTempName('home', 'index')).toBeUndefined();
    expect(indexFromTempName('', 'index')).toBeUndefined();
  });

  it('ignores letter modes', () => {
    expect(indexFromTempName('1', 'index_letter')).toBeUndefined();
  });

  it('strips the parent chain in chain mode', () => {
    expect(indexFromTempName('123', 'chain_index', '12')).toBe(3);
    expect(indexFromTempName('1-2-3', 'chain_index', '1-2', '-')).toBe(3);
    expect(indexFromTempName('53', 'chain_index', '12')).toBeUndefined();
    expect(indexFromTempName('4', 'chain_index')).toBe(4);
  });

  it('spots a hand-renamed hole', () => {
    expect(tempNameDiffersFromIndex('1', 'index', { bookmark_index: 2 })).toBe(true);
    expect(tempNameDiffersFromIndex('2', 'index', { bookmark_index: 2 })).toBe(false);
    expect(tempNameDiffersFromIndex('1', 'index', {})).toBe(false);
  });
});

describe('auto bookmark honors hand-typed temp names', () => {
  it('uses a temp name typed before the index was assigned', async () => {
    const taken = sig('OLD-100', undefined, JSON.stringify({ bookmark_index: 1 }));
    const { updatedSignature } = await run(sig('NEW-100', '1'), [taken]);
    expect(indexOf(updatedSignature)).toBe(1);
    expect(updatedSignature.temporary_name).toBe('1');
  });

  it('moves an existing hole to the index it was renamed to', async () => {
    const { updatedSignature, shouldUpdate } = await run(sig('NEW-100', '1', JSON.stringify({ bookmark_index: 2 })));
    expect(shouldUpdate).toBe(true);
    expect(indexOf(updatedSignature)).toBe(1);
  });

  it('keeps the index when a hole is renamed to a non-index', async () => {
    const { updatedSignature } = await run(sig('NEW-100', 'home', JSON.stringify({ bookmark_index: 2 })));
    expect(indexOf(updatedSignature)).toBe(2);
  });

  it('skips indices other holes were hand-named with', async () => {
    const { updatedSignature } = await run(sig('NEW-100'), [sig('OLD-100', '1')]);
    expect(indexOf(updatedSignature)).toBe(2);
    expect(updatedSignature.temporary_name).toBe('2');
  });

  it('does not count non-wormhole signatures', async () => {
    const relic = { ...sig('REL-100', '1'), group: SignatureGroup.RelicSite };
    const { updatedSignature } = await run(sig('NEW-100'), [relic]);
    expect(indexOf(updatedSignature)).toBe(1);
  });

  it('works with chain names', async () => {
    const settings = { bookmark_auto_temp_name: 'chain_index', system_auto_tag: 'chain_index' };
    const { updatedSignature } = await run(sig('NEW-100', '113'), [], settings, '11');
    expect(indexOf(updatedSignature)).toBe(3);
    expect(parseSignatureCustomInfo(updatedSignature.custom_info).bookmark_index_chained).toBe('113');

    const next = await run(sig('NEXT-100'), [sig('OLD-100', '111')], settings, '11');
    expect(next.updatedSignature.temporary_name).toBe('112');
  });
});
