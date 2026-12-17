import { handleAutoBookmark } from '@/hooks/Mapper/helpers/bookmarkFormatHelper';
import { SystemSignature } from '@/hooks/Mapper/types';
import { assignPasteIndexes } from './pasteIndex';

const sig = (eve_id: string, extra: Partial<SystemSignature> = {}) =>
  ({ eve_id, group: 'Wormhole', kind: 'Cosmic Signature', name: '', ...extra }) as unknown as SystemSignature;
const info = (s: SystemSignature) => JSON.parse(s.custom_info || '{}');
const settings = { index_on_paste: true, bookmark_auto_temp_name: 'chain_index' };
const base = { existing: [], systemId: 'B', systemSignatures: {}, systemTempName: '1' };

describe('assignPasteIndexes', () => {
  it('does nothing with the setting off', () => {
    const added = [sig('AAA-111')];
    const out = assignPasteIndexes({ ...base, added, updated: [], settings: { ...settings, index_on_paste: false } });
    expect(out.added[0]).toBe(added[0]);
  });

  it('numbers new wormholes in ID order after the system chain', () => {
    const out = assignPasteIndexes({ ...base, added: [sig('ZZZ-999'), sig('AAA-111')], updated: [], settings });
    expect(out.added.map(s => s.temporary_name)).toEqual(['12', '11']);
    expect(info(out.added[1])).toMatchObject({ bookmark_index: 1, bookmark_index_chained: '11' });
  });

  it('skips numbers already used, other groups, linked and numbered holes', () => {
    const used = sig('OLD-100', { custom_info: JSON.stringify({ bookmark_index: 1 }), temporary_name: '11' });
    const linked = sig('LNK-200', { linked_system: { solar_system_id: 5 } as SystemSignature['linked_system'] });
    const gas = sig('GAS-300', { group: 'Gas Site' } as Partial<SystemSignature>);
    const out = assignPasteIndexes({
      ...base,
      existing: [used, linked, gas],
      added: [sig('NEW-400')],
      updated: [used, linked, gas],
      settings,
    });
    expect(out.added[0].temporary_name).toBe('12');
    expect(out.updated).toEqual([used, linked, gas]);
  });

  it('keeps a hand-typed temp name and takes its number', () => {
    const out = assignPasteIndexes({
      ...base,
      added: [sig('AAA-111', { temporary_name: '14' })],
      updated: [],
      settings,
    });
    expect(out.added[0].temporary_name).toBe('14');
    expect(info(out.added[0]).bookmark_index).toBe(4);
  });
});

describe('a hole numbered at paste that leads to a system already on the map', () => {
  it('loses its number and its auto temp name', async () => {
    const pasted = sig('RET-111', {
      temporary_name: '12',
      custom_info: JSON.stringify({ bookmark_index: 2, bookmark_index_chained: '12' }),
    });
    const { updatedSignature } = await handleAutoBookmark(
      pasted,
      { bookmark_auto_temp_name: 'chain_index' },
      {},
      'B',
      'B',
      {},
      null,
      'A',
      'A',
      [],
      '1',
      true,
    );
    expect(info(updatedSignature).bookmark_index).toBeUndefined();
    expect(updatedSignature.temporary_name).toBeNull();
  });

  it('keeps a temp name typed by hand', async () => {
    const pasted = sig('RET-111', {
      temporary_name: 'home',
      custom_info: JSON.stringify({ bookmark_index: 2, bookmark_index_chained: '12' }),
    });
    const { updatedSignature } = await handleAutoBookmark(
      pasted,
      { bookmark_auto_temp_name: 'chain_index' },
      {},
      'B',
      'B',
      {},
      null,
      'A',
      'A',
      [],
      '1',
      true,
    );
    expect(updatedSignature.temporary_name).toBe('home');
  });
});
