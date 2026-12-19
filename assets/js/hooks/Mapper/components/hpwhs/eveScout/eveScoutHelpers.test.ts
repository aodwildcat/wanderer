import { EveScoutConnection, hoursLeft, sortConnections } from './eveScoutHelpers';

const NOW = Date.parse('2026-12-19T12:00:00Z');

const conn = (id: string, system_name: string, security: string, expires_at: string, region_name = 'R') =>
  ({ id, system_id: 1, system_name, security, expires_at, region_name }) as EveScoutConnection;

describe('hoursLeft', () => {
  it('counts hours to expiry', () => {
    expect(hoursLeft('2026-12-19T15:30:00Z', NOW)).toBeCloseTo(3.5);
  });
  it('is 0 once expired and null for a bad date', () => {
    expect(hoursLeft('2026-12-19T10:00:00Z', NOW)).toBe(0);
    expect(hoursLeft('nope', NOW)).toBeNull();
  });
});

describe('sortConnections', () => {
  const list = [
    conn('a', 'Serad', '0.5', '2026-12-19T14:00:00Z', 'Derelik'),
    conn('b', 'Amygnon', '0.6', '2026-12-20T02:00:00Z', 'Verge Vendor'),
    conn('c', 'J150026', '-1.0', '2026-12-19T20:00:00Z', 'D-R00023'),
  ];

  it('sorts by time left, longest first', () => {
    expect(sortConnections(list, 'time', true, NOW).map(c => c.id)).toEqual(['b', 'c', 'a']);
  });
  it('sorts by security and by name', () => {
    expect(sortConnections(list, 'security', true, NOW).map(c => c.id)).toEqual(['b', 'a', 'c']);
    expect(sortConnections(list, 'system', false, NOW).map(c => c.id)).toEqual(['b', 'c', 'a']);
  });
  it('does not change the list it was given', () => {
    sortConnections(list, 'system', false, NOW);
    expect(list.map(c => c.id)).toEqual(['a', 'b', 'c']);
  });
});
