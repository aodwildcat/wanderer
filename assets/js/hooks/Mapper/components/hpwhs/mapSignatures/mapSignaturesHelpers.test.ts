import {
  MapSignatureRow,
  displayName,
  filterSignatures,
  formatAge,
  groupOf,
  sortSignatures,
} from './mapSignaturesHelpers';

const NOW = Date.parse('2026-12-19T12:00:00Z');

const row = (p: Partial<MapSignatureRow>): MapSignatureRow => ({
  eve_id: 'AAA-111',
  solar_system_id: 1,
  systemName: 'J100001',
  tempName: '',
  ...p,
});

const rows = [
  row({
    eve_id: 'GAS-001',
    group: 'Gas Site',
    name: 'Vital Core Reservoir',
    systemName: 'J154735',
    tempName: 'Home',
    updated_at: '2026-12-19T11:00:00Z',
  }),
  row({
    eve_id: 'WHH-002',
    group: 'Wormhole',
    type: 'H296',
    systemName: 'J161115',
    tempName: '1',
    updated_at: '2026-12-19T11:50:00Z',
  }),
  row({ eve_id: 'UNK-003', group: '', systemName: 'J145211', updated_at: '2026-12-18T12:00:00Z' }),
  row({
    eve_id: 'GAS-004',
    group: 'Gas Site',
    name: 'Bountiful Frontier Reservoir',
    systemName: 'J161115',
    tempName: '1',
    updated_at: '2026-12-19T09:00:00Z',
  }),
];

describe('groupOf and displayName', () => {
  it('treats a missing group as an unscanned cosmic signature', () => {
    expect(groupOf(rows[2])).toBe('Cosmic Signature');
  });
  it('shows the wormhole type when there is no site name', () => {
    expect(displayName(rows[1])).toBe('H296');
    expect(displayName(rows[0])).toBe('Vital Core Reservoir');
  });
});

describe('filterSignatures', () => {
  it('keeps only the chosen groups', () => {
    expect(filterSignatures(rows, ['Gas Site'], '').map(r => r.eve_id)).toEqual(['GAS-001', 'GAS-004']);
  });
  it('searches id, name, type and both system names', () => {
    const all = ['Gas Site', 'Wormhole', 'Cosmic Signature'];
    expect(filterSignatures(rows, all, 'vital').map(r => r.eve_id)).toEqual(['GAS-001']);
    expect(filterSignatures(rows, all, 'h296').map(r => r.eve_id)).toEqual(['WHH-002']);
    expect(filterSignatures(rows, all, 'home').map(r => r.eve_id)).toEqual(['GAS-001']);
    expect(filterSignatures(rows, all, 'j145').map(r => r.eve_id)).toEqual(['UNK-003']);
  });
});

describe('sortSignatures', () => {
  it('sorts by age, newest first when ascending', () => {
    expect(sortSignatures(rows, 'age', false, NOW).map(r => r.eve_id)).toEqual([
      'WHH-002',
      'GAS-001',
      'GAS-004',
      'UNK-003',
    ]);
  });
  it('sorts by system using the temporary name when there is one', () => {
    expect(sortSignatures(rows, 'system', false, NOW).map(r => r.eve_id)).toEqual([
      'GAS-004',
      'WHH-002',
      'GAS-001',
      'UNK-003',
    ]);
  });
});

describe('formatAge', () => {
  it('shows minutes, hours or days', () => {
    expect(formatAge('2026-12-19T11:55:00Z', NOW)).toBe('5m');
    expect(formatAge('2026-12-19T09:00:00Z', NOW)).toBe('3h');
    expect(formatAge('2026-12-16T12:00:00Z', NOW)).toBe('3d');
    expect(formatAge(null, NOW)).toBe('');
  });
});
