import { handleAutoBookmark } from '../bookmarkFormatHelper';
import { parseSignatureCustomInfo } from '../parseSignatureCustomInfo';
import { indexFromTempName, parentChainFromSystemTempName, tempNameDiffersFromIndex } from './tempNameIndex';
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

describe('chain follows the system temp name, not the tag', () => {
  const settings = { bookmark_auto_temp_name: 'chain_index' };
  const parentHole = (chained: string, inserted_at: string) =>
    ({
      ...sig(`P${chained}-100`, chained, JSON.stringify({ bookmark_index: 1, bookmark_index_chained: chained })),
      inserted_at,
      linked_system: { solar_system_id: 31000011 },
    }) as SystemSignature;

  const runIn = (systemTempName: string | null, otherSystems: Record<string, SystemSignature[]> = {}) =>
    handleAutoBookmark(
      sig('NEW-100'),
      settings,
      { current: [], ...otherSystems },
      'current',
      '31000011',
      {},
      null,
      undefined,
      undefined,
      undefined,
      systemTempName,
    );

  it('reads the parent chain from the system temp name', () => {
    expect(parentChainFromSystemTempName('121')).toBe('121');
    expect(parentChainFromSystemTempName('1-2-1', '-')).toBe('1-2-1');
    expect(parentChainFromSystemTempName('0')).toBeNull();
    expect(parentChainFromSystemTempName('00')).toBeNull();
    expect(parentChainFromSystemTempName('home')).toBeUndefined();
    expect(parentChainFromSystemTempName('')).toBeUndefined();
    expect(parentChainFromSystemTempName(null)).toBeUndefined();
  });

  it('prefers the system temp name over an older hole into the same system', async () => {
    // A hole named "1" (say, from home) also leads here and is older: it used to win, giving "11"
    const older = { home: [parentHole('1', '2026-01-01T00:00:00Z')] };
    const { updatedSignature } = await runIn('121', older);
    expect(updatedSignature.temporary_name).toBe('1211');
  });

  it('treats a system named 0 or 00 as the root', async () => {
    const older = { other: [parentHole('5', '2026-01-01T00:00:00Z')] };
    expect((await runIn('0', older)).updatedSignature.temporary_name).toBe('1');
  });

  it('falls back to the parent hole when the system name is not a chain', async () => {
    const parents = { other: [parentHole('12', '2026-01-01T00:00:00Z')] };
    expect((await runIn('home', parents)).updatedSignature.temporary_name).toBe('121');
    expect((await runIn(null, parents)).updatedSignature.temporary_name).toBe('121');
  });

  it('treats a system with no chain name and no parent hole as the root', async () => {
    expect((await runIn('home')).updatedSignature.temporary_name).toBe('1');
  });
});
