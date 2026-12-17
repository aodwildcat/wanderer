import { handleAutoBookmark } from '@/hooks/Mapper/helpers/bookmarkFormatHelper';
import { parseSignatureCustomInfo } from '@/hooks/Mapper/helpers/parseSignatureCustomInfo';
import { SignatureGroup, SignatureKind, SystemSignature } from '@/hooks/Mapper/types';
import { getChainPrompt, withChainNumber } from './chainIndexPrompt';

const sig = (eve_id: string, extra: Partial<SystemSignature> = {}): SystemSignature => ({
  eve_id,
  kind: SignatureKind.CosmicSignature,
  group: SignatureGroup.Wormhole,
  name: '',
  type: '',
  ...extra,
});

const chain = {
  bookmark_auto_temp_name: 'chain_index',
  bookmark_name_format: '{chain_index} {sig}',
  index_after_jump: true,
};

const base = {
  sourceSystemUuid: 'src',
  sourceSolarSystemId: '31000011',
  targetSolarSystemId: '31000022',
  targetSystemUuid: 'tgt',
};

describe('chain number prompt', () => {
  it('only asks with "Assign Index after jump" on', () => {
    const prompt = getChainPrompt({
      ...base,
      signature: sig('ABC-123'),
      settings: { ...chain, index_after_jump: false },
      systemSignatures: {},
    });
    expect(prompt).toBeNull();
  });

  it('does not ask again for a hole numbered at paste', () => {
    const signature = { ...sig('ABC-123'), custom_info: JSON.stringify({ bookmark_index: 3 }) };
    expect(
      getChainPrompt({ ...base, signature, settings: { ...chain, index_on_paste: true }, systemSignatures: {} }),
    ).toBeNull();
    expect(getChainPrompt({ ...base, signature, settings: chain, systemSignatures: {} })?.suggested).toBe(3);
  });

  it('only asks in numeric chain mode', () => {
    for (const mode of ['', 'index', 'index_letter', 'chain_index_letters']) {
      const prompt = getChainPrompt({
        ...base,
        signature: sig('ABC-123'),
        settings: { bookmark_auto_temp_name: mode, index_after_jump: true },
        systemSignatures: {},
      });
      expect(prompt).toBeNull();
    }
  });

  it('shows the parent chain from the system temp name and suggests the next free number', () => {
    const used = sig('OLD-100', { custom_info: JSON.stringify({ bookmark_index: 1, bookmark_index_chained: '121' }) });
    const prompt = getChainPrompt({
      ...base,
      signature: sig('ABC-123'),
      settings: chain,
      systemSignatures: { src: [used] },
      sourceSystemTempName: '12',
    });
    expect(prompt).toMatchObject({ prefix: '12', suggested: 2, taken: [1] });
  });

  it('includes the separator in the prefix', () => {
    const prompt = getChainPrompt({
      ...base,
      signature: sig('ABC-123'),
      settings: { ...chain, bookmark_custom_mapping: { chain_separator: '-' } },
      systemSignatures: {},
      sourceSystemTempName: '1-2',
    });
    expect(prompt?.prefix).toBe('1-2-');
  });

  it('has no prefix in a root system', () => {
    const prompt = getChainPrompt({ ...base, signature: sig('ABC-123'), settings: chain, systemSignatures: {} });
    expect(prompt).toMatchObject({ prefix: '', suggested: 1, taken: [] });
  });

  it('skips return holes when they are ignored', () => {
    const back = sig('K16-200', { linked_system: { solar_system_id: 31000011 } as SystemSignature['linked_system'] });
    const prompt = getChainPrompt({
      ...base,
      signature: sig('ABC-123'),
      settings: { ...chain, bookmark_return_hole_ignore: true },
      systemSignatures: { tgt: [back] },
    });
    expect(prompt).toBeNull();
  });

  it('turns 12 + 4 into hole 124 and copies 124', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const signature = sig('ABC-123');
    const prompt = getChainPrompt({
      ...base,
      signature,
      settings: chain,
      systemSignatures: {},
      sourceSystemTempName: '12',
    });
    const named = withChainNumber(signature, prompt!, '4');

    const { updatedSignature } = await handleAutoBookmark(
      named,
      chain,
      {},
      'src',
      '31000011',
      {},
      null,
      'tgt',
      '31000022',
      undefined,
      '12',
    );

    expect(updatedSignature.temporary_name).toBe('124');
    const info = parseSignatureCustomInfo(updatedSignature.custom_info);
    expect(info.bookmark_index).toBe(4);
    expect(info.bookmark_index_chained).toBe('124');
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/^124 /));
  });

  it('keeps the typed number even if the map data shifts before saving (1 + 1 stayed 10)', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const settings = { ...chain, bookmark_wormholes_start_at_zero: true };

    const signature = sig('LRF-525');
    const prompt = getChainPrompt({
      ...base,
      signature,
      settings,
      systemSignatures: {},
      sourceSystemTempName: '1',
    });
    expect(prompt).toMatchObject({ prefix: '1', suggested: 0 });
    const named = withChainNumber(signature, prompt!, '1');

    // By save time the system's name isn't seen any more (the case that gave "10")
    const { updatedSignature } = await handleAutoBookmark(
      named,
      settings,
      {},
      'src',
      '31000011',
      {},
      null,
      'tgt',
      '31000022',
      undefined,
      null,
    );

    expect(updatedSignature.temporary_name).toBe('11');
    const info = parseSignatureCustomInfo(updatedSignature.custom_info);
    expect(info.bookmark_index).toBe(1);
    expect(info.bookmark_index_chained).toBe('11');
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/^11 /));
  });
});
