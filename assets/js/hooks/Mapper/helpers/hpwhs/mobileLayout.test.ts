import { isTap, phoneTabs, tapTarget } from './mobileLayout';

describe('phone layout', () => {
  const all = ['info', 'signatures', 'local', 'routes', 'kills'];

  it('puts Signatures first, then the panels that are switched on', () => {
    expect(phoneTabs(all, ['info', 'local', 'routes', 'signatures'])).toEqual([
      'signatures',
      'info',
      'local',
      'routes',
    ]);
  });

  it('always has Signatures, even if it is switched off', () => {
    expect(phoneTabs(all, ['kills'])).toEqual(['signatures', 'kills']);
    expect(phoneTabs(all, [])).toEqual(['signatures']);
  });

  it('tells a tap from a drag or a long press', () => {
    expect(isTap(3, 4, 120)).toBe(true);
    expect(isTap(20, 0, 120)).toBe(false);
    expect(isTap(0, 0, 900)).toBe(false);
  });

  it('knows whether a tap hit a system, the empty map or something else', () => {
    document.body.innerHTML = `
      <div class="react-flow__pane"><span id="pane"></span></div>
      <div class="react-flow__node"><b id="node"></b></div>
      <button id="btn"></button>`;
    expect(tapTarget(document.getElementById('node'))).toBe('system');
    expect(tapTarget(document.getElementById('pane'))).toBe('map');
    expect(tapTarget(document.getElementById('btn'))).toBe('other');
    expect(tapTarget(null)).toBe('other');
  });
});
