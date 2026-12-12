import { SignatureGroup, SignatureKind, SystemSignature } from '@/hooks/Mapper/types';
import {
  formatScanAgeLong,
  getScanProgress,
  formatScanAgeShort,
  isSignatureIdentified,
  newestSignatureTime,
  parseServerTimestamp,
  SCAN_AGE_COLORS,
  scanAgeColor,
  scanAgeHours,
  scanPercent,
} from './scanAge';

const HOUR = 3600 * 1000;
const sig = (group: SignatureGroup | undefined, updated_at?: string, extra: object = {}): SystemSignature =>
  ({
    eve_id: `S-${Math.random()}`,
    kind: SignatureKind.CosmicSignature,
    group,
    name: '',
    type: '',
    updated_at,
    ...extra,
  }) as SystemSignature;

describe('scan age helpers', () => {
  it('reads the server format as UTC, whatever the local time zone', () => {
    expect(parseServerTimestamp('2026/12/12 06:51:57')).toBe(Date.UTC(2026, 11, 12, 6, 51, 57));
    expect(parseServerTimestamp('2026-12-12T06:51:57Z')).toBe(Date.UTC(2026, 11, 12, 6, 51, 57));
    expect(parseServerTimestamp(null)).toBe(0);
    expect(parseServerTimestamp('garbage')).toBe(0);
  });

  it('counts a signature as scanned once its group is known', () => {
    expect(isSignatureIdentified({ group: SignatureGroup.Wormhole })).toBe(true);
    expect(isSignatureIdentified({ group: SignatureGroup.CosmicSignature })).toBe(false);
    expect(isSignatureIdentified({ group: undefined as unknown as SignatureGroup })).toBe(false);
  });

  it('takes the newest signature time as the last scan', () => {
    const sigs = [sig(undefined, '2026/12/12 01:00:00'), sig(undefined, '2026/12/12 05:00:00')];
    expect(newestSignatureTime(sigs)).toBe(Date.UTC(2026, 11, 12, 5));
    expect(newestSignatureTime([])).toBe(0);
  });

  it('formats and colours ages', () => {
    const now = Date.UTC(2026, 11, 12, 12);
    expect(scanAgeHours(now - 3.5 * HOUR, now)).toBe(3);
    expect(scanAgeHours(now + HOUR, now)).toBe(0);
    expect(formatScanAgeShort(5)).toBe('5h');
    expect(formatScanAgeShort(49)).toBe('2d');
    expect(formatScanAgeLong(now - 20 * 1000, now)).toBe('just now');
    expect(formatScanAgeLong(now - 25 * 60 * 1000, now)).toBe('25 min ago');
    expect(formatScanAgeLong(now - 3 * HOUR, now)).toBe('3h ago');
    expect(formatScanAgeLong(now - 52 * HOUR, now)).toBe('2d 4h ago');
    expect(scanAgeColor(1)).toBe(SCAN_AGE_COLORS.fresh);
    expect(scanAgeColor(6)).toBe(SCAN_AGE_COLORS.aging);
    expect(scanAgeColor(12)).toBe(SCAN_AGE_COLORS.stale);
    expect(scanAgeColor(500)).toBe(SCAN_AGE_COLORS.ancient);
  });

  it('works out the panel progress, ignoring signatures pending delete', () => {
    const sigs = [
      sig(SignatureGroup.Wormhole, '2026/12/12 05:00:00'),
      sig(SignatureGroup.CosmicSignature, '2026/12/12 05:00:00'),
      sig(SignatureGroup.CosmicSignature, '2026/12/12 05:00:00'),
      sig(SignatureGroup.Wormhole, '2026/12/12 09:00:00', { deleted: true }),
    ];
    expect(getScanProgress(sigs)).toEqual({ total: 3, identified: 1, scannedAt: Date.UTC(2026, 11, 12, 5) });
    expect(scanPercent(1, 3)).toBe(33);
    expect(scanPercent(0, 0)).toBe(0);
  });
});
