// hpwhs fork: the "last scanned" tab on a system box (idea and colours from guarzo's fork).
import { TooltipPosition, WdTooltipWrapper } from '@/hooks/Mapper/components/ui-kit';
import {
  formatScanAgeLong,
  formatScanAgeShort,
  parseServerTimestamp,
  scanAgeColor,
  scanAgeHours,
  scanPercent,
} from '@/hooks/Mapper/helpers/hpwhs/scanAge';
import { useScanInfoNow, useSystemScanInfo } from './scanInfoStore';

type Props = { solarSystemId: string | number | undefined; className?: string };

export const ScanAgeBookmark = ({ solarSystemId, className }: Props) => {
  const info = useSystemScanInfo(solarSystemId);
  const now = useScanInfoNow();
  const scannedAt = parseServerTimestamp(info?.scanned_at);
  if (!info || !scannedAt) return null; // never scanned: no tab

  const hours = scanAgeHours(scannedAt, now);
  const tip = `Last scanned ${formatScanAgeLong(scannedAt, now)} · ${info.identified}/${info.total} identified (${scanPercent(info.identified, info.total)}%)`;

  // The tab must be a direct child of the node's bookmark row for its styles to apply,
  // so the tooltip goes inside it.
  return (
    <div className={className} style={{ backgroundColor: scanAgeColor(hours) }}>
      <WdTooltipWrapper content={tip} position={TooltipPosition.top}>
        <span className="[text-shadow:_0_1px_0_rgb(0_0_0_/_40%)]">{formatScanAgeShort(hours)}</span>
      </WdTooltipWrapper>
    </div>
  );
};
