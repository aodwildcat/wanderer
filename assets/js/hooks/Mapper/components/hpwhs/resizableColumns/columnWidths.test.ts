import {
  clampWidth,
  columnIdOf,
  DEFAULT_COLUMN_WIDTH,
  loadWidths,
  parseWidths,
  saveWidths,
  sumWidths,
} from './columnWidths';

describe('column widths', () => {
  beforeEach(() => localStorage.clear());

  it('parses only positive numbers and rounds them', () => {
    expect(parseWidths('{"a":10.6,"b":"x","c":-1,"d":0}')).toEqual({ a: 11 });
  });

  it('ignores bad or missing data', () => {
    expect(parseWidths(null)).toEqual({});
    expect(parseWidths('not json')).toEqual({});
    expect(parseWidths('[1,2]')).toEqual({});
  });

  it('saves and loads per table, and clears when empty', () => {
    saveWidths('t1', { a: 50 });
    saveWidths('t2', { a: 70 });
    expect(loadWidths('t1')).toEqual({ a: 50 });
    expect(loadWidths('t2')).toEqual({ a: 70 });
    saveWidths('t1', {});
    expect(loadWidths('t1')).toEqual({});
  });

  it('clamps to a minimum', () => {
    expect(clampWidth(3)).toBe(24);
    expect(clampWidth(100.4)).toBe(100);
  });

  it('sums visible columns, defaulting unknown ones', () => {
    expect(sumWidths({ a: 10, b: 20 }, ['a', 'c'])).toBe(10 + DEFAULT_COLUMN_WIDTH);
  });

  it('reads the column id from the marker class', () => {
    const th = document.createElement('th');
    th.className = 'p-sortable hpwhs-rc--eve_id other';
    expect(columnIdOf(th)).toBe('eve_id');
    expect(columnIdOf(document.createElement('th'))).toBeUndefined();
    expect(columnIdOf(null)).toBeUndefined();
  });
});
