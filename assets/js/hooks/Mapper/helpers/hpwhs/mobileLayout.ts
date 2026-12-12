// hpwhs fork: phone layout helpers (pure, so they can be tested).

/** Phones: narrow screens, or a touch screen in landscape with little height. */
export const PHONE_MEDIA_QUERY = '(max-width: 767px), (pointer: coarse) and (max-height: 500px)';

export const SIGNATURES_TAB = 'signatures';

/**
 * Tabs for the phone sheet: the panels the user has switched on, Signatures always
 * included and always first, in the order the panel list gives.
 */
export const phoneTabs = (allIds: string[], visibleIds: string[]): string[] => {
  const shown = allIds.filter(id => id === SIGNATURES_TAB || visibleIds.includes(id));
  return [SIGNATURES_TAB, ...shown.filter(id => id !== SIGNATURES_TAB)];
};

/** A tap rather than a drag or a long press. */
export const isTap = (dx: number, dy: number, ms: number) => Math.hypot(dx, dy) < 10 && ms < 600;

export type TapTarget = 'system' | 'map' | 'other';

/** What a tap landed on, from the element it hit. */
export const tapTarget = (el: Element | null): TapTarget => {
  if (!el) return 'other';
  if (el.closest('.react-flow__node')) return 'system';
  if (el.closest('.react-flow__pane')) return 'map';
  return 'other';
};
