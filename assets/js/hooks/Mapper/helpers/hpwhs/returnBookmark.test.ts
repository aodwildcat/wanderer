import { formatBookmarkName } from '@/hooks/Mapper/helpers/bookmarkFormatHelper';
import { SystemSignature } from '@/hooks/Mapper/types';
import { findReturnBookmarkSource } from './returnBookmark';

const sys = (id: string, temporary_name: string | null, system_class = 5) => ({
  id,
  temporary_name,
  system_static_info: { system_class },
});
const sig = (eve_id: string, linkedTo: number, extra: Partial<SystemSignature> = {}) =>
  ({
    eve_id,
    group: 'Wormhole',
    type: 'H296',
    linked_system: { solar_system_id: linkedTo },
    ...extra,
  }) as unknown as SystemSignature;

const systems = [sys('100', '1'), sys('200', '12'), sys('300', '123')];

describe('findReturnBookmarkSource', () => {
  it('finds the parent through its numbered hole, with the connection status', () => {
    const forward = sig('FWD-111', 200, { custom_info: JSON.stringify({ bookmark_index: 2, time_status: 0 }) });
    const res = findReturnBookmarkSource(
      '200',
      systems,
      [{ source: '100', target: '200', time_status: 2, mass_status: 1 }],
      {
        '100': [forward],
      },
    );
    expect(res?.parent.id).toBe('100');
    expect(res?.signature.type).toBe('H296');
    expect(res?.signature.temporary_name).toBe('1');
    expect(JSON.parse(res!.signature.custom_info!)).toMatchObject({ time_status: 2, mass_status: 1 });
    expect(JSON.parse(res!.signature.custom_info!).bookmark_index).toBeUndefined();
  });

  it("prefers the numbered forward hole over a child's return hole", () => {
    const childReturn = sig('RET-333', 200, { inserted_at: '2026-01-01T00:00:00Z' });
    const forward = sig('FWD-111', 200, {
      inserted_at: '2026-06-01T00:00:00Z',
      custom_info: JSON.stringify({ bookmark_index: 2 }),
    });
    const res = findReturnBookmarkSource('200', systems, [], { '300': [childReturn], '100': [forward] });
    expect(res?.parent.id).toBe('100');
  });

  it('falls back to the connection that leads here', () => {
    const res = findReturnBookmarkSource('200', systems, [{ source: '100', target: '200' }], {});
    expect(res?.parent.id).toBe('100');
    expect(res?.signature.type).toBe('');
  });

  it('is null for a system nothing leads into', () => {
    expect(findReturnBookmarkSource('100', systems, [{ source: '100', target: '200' }], {})).toBeNull();
  });

  it('formats with the parent class as destination and no sig or index', () => {
    const res = findReturnBookmarkSource('200', systems, [{ source: '100', target: '200' }], {})!;
    const text = formatBookmarkName(
      'R {chain_index} {dest_type} {temporary_name} {temporary_name_current} {sig}',
      res.signature,
      'C5',
      '',
      {},
      false,
      {},
      {},
      '200',
      '200',
      [],
      '12',
    );
    expect(text).toBe('R C5 1 12');
  });
});
