import { TimeStatus } from '@/hooks/Mapper/types';
import { eolMinutes, findEolSince, formatEolAge, formatEveTime, isEolStatus } from './eolAge';

describe('EOL timer', () => {
  it('counts 1H and 4H as EOL, nothing else', () => {
    expect(isEolStatus(TimeStatus._1h)).toBe(true);
    expect(isEolStatus(TimeStatus._4h)).toBe(true);
    expect(isEolStatus(TimeStatus._4h30m)).toBe(false);
    expect(isEolStatus(TimeStatus._16h)).toBe(false);
    expect(isEolStatus(undefined)).toBe(false);
  });

  it('works out minutes since it went EOL', () => {
    const now = Date.parse('2026-12-12T10:00:30Z');
    expect(eolMinutes('2026-12-12T08:55:00Z', now)).toBe(65);
    expect(eolMinutes('2026-12-12T10:05:00Z', now)).toBe(0);
    expect(eolMinutes(undefined, now)).toBeNull();
    expect(eolMinutes('garbage', now)).toBeNull();
  });

  it('formats the age short enough for the map', () => {
    expect(formatEolAge(0)).toBe('0m');
    expect(formatEolAge(37)).toBe('37m');
    expect(formatEolAge(125)).toBe('2h 05m');
    expect(formatEolAge(27 * 60 + 10)).toBe('1d 3h');
  });

  it('shows the start in EVE time', () => {
    expect(formatEveTime('2026-12-12T05:07:00Z')).toBe('05:07');
  });

  it('finds the time whichever way round the connection is stored', () => {
    const times = { '1_2': 'a' };
    expect(findEolSince(times, '1', '2')).toBe('a');
    expect(findEolSince(times, '2', '1')).toBe('a');
    expect(findEolSince(times, '1', '3')).toBeUndefined();
  });
});
