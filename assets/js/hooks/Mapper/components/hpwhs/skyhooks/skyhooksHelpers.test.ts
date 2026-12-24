import {
  ageText,
  bridgeNow,
  formatIsk,
  reagentShort,
  securityKey,
  Skyhook,
  sortSkyhooks,
  windowState,
} from './skyhooksHelpers';

const T0 = Date.parse('2026-12-21T12:00:00Z');
const hook = (over: Partial<Skyhook>): Skyhook => ({
  system_id: 1,
  system: 'A',
  planet: 'A I',
  open: true,
  start: '2026-12-21T11:00:00Z',
  end: '2026-12-21T13:00:00Z',
  jumps: 1,
  ...over,
});

describe('skyhooks helpers', () => {
  it('formats ISK', () => {
    expect(formatIsk(1_234_567_890)).toBe('1.23B');
    expect(formatIsk(12_345_678_900)).toBe('12.3B');
    expect(formatIsk(167_154_261)).toBe('167M');
    expect(formatIsk(4_500)).toBe('5K');
    expect(formatIsk(null)).toBe('');
  });

  it('rounds security to the map colour keys', () => {
    expect(securityKey(-0.088)).toBe('-0.1');
    expect(securityKey(-0.581)).toBe('-0.6');
    expect(securityKey(undefined)).toBe('');
  });

  it('shortens reagent names', () => {
    expect(reagentShort('Superionic Ice')).toBe('Ice');
    expect(reagentShort('Magmatic Gas')).toBe('Magmatic');
    expect(reagentShort(undefined)).toBe('');
  });

  it('describes the raid window', () => {
    expect(windowState(hook({}), T0).text).toBe('open, 1h 00m left');
    expect(windowState(hook({ start: '2026-12-21T12:30:00Z', end: '2026-12-21T14:00:00Z' }), T0).text).toBe(
      'opens in 30m',
    );
    expect(windowState(hook({ end: '2026-12-21T11:59:00Z' }), T0).kind).toBe('over');
  });

  it("follows the bridge's clock", () => {
    expect(bridgeNow('2026-12-21T12:00:00Z', 5_000, 65_000)).toBe(T0 + 60_000);
    expect(bridgeNow(undefined, 5_000, 65_000)).toBe(65_000);
  });

  it('describes ages', () => {
    expect(ageText('2026-12-21T11:30:00Z', T0)).toBe('30m ago');
    expect(ageText('2026-12-20T12:00:00Z', T0)).toBe('24h ago');
    expect(ageText('2026-12-13T12:00:00Z', T0)).toBe('8d ago');
    expect(ageText(null, T0)).toBe('');
  });

  it('sorts by jumps then value, and by window with open ones first', () => {
    const a = hook({ system: 'A', jumps: 2, est_value: 5 });
    const b = hook({ system: 'B', jumps: 1, est_value: 1 });
    const c = hook({ system: 'C', jumps: 1, est_value: 9 });
    expect(sortSkyhooks([a, b, c], 'jumps', false, T0).map(s => s.system)).toEqual(['C', 'B', 'A']);
    expect(sortSkyhooks([a, b, c], 'est', true, T0).map(s => s.system)).toEqual(['C', 'A', 'B']);
    const soon = hook({ system: 'S', start: '2026-12-21T12:10:00Z', end: '2026-12-21T14:00:00Z' });
    expect(sortSkyhooks([soon, a], 'window', false, T0).map(s => s.system)).toEqual(['A', 'S']);
  });
});
