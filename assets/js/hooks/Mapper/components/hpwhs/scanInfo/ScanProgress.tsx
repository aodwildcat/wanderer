// hpwhs fork: "% scanned" bar and "scanned X ago" for the Signatures panel header
// (bar from leesolway's fork).
import { useEffect, useState } from 'react';

import { WdTooltipWrapper } from '@/hooks/Mapper/components/ui-kit';
import { formatScanAgeLong, getScanProgress, scanPercent } from '@/hooks/Mapper/helpers/hpwhs/scanAge';
import { SystemSignature } from '@/hooks/Mapper/types';

type Props = { signatures: SystemSignature[]; compact?: boolean };

export const ScanProgress = ({ signatures, compact }: Props) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30 * 1000);
    return () => clearInterval(t);
  }, []);

  const { total, identified, scannedAt } = getScanProgress(signatures);
  if (total === 0) return null;

  const pct = scanPercent(identified, total);
  const age = scannedAt ? formatScanAgeLong(scannedAt, now) : null;

  return (
    <WdTooltipWrapper
      className="shrink-0"
      content={`${identified}/${total} identified (${total - identified} unknown)${age ? ` · last scanned ${age}` : ''}`}
    >
      <div className="flex items-center gap-1.5 select-none">
        <div className="w-10 h-1.5 rounded-full bg-neutral-700/60 overflow-hidden shrink-0">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="text-stone-400 whitespace-nowrap">
          {pct}%{!compact && age ? ` · ${age}` : ''}
        </div>
      </div>
    </WdTooltipWrapper>
  );
};
