// hpwhs fork: small label next to an EOL wormhole connection showing how long it has been EOL.
import clsx from 'clsx';

import { WdTooltipWrapper } from '@/hooks/Mapper/components/ui-kit/WdTooltipWrapper';
import { TooltipPosition } from '@/hooks/Mapper/components/ui-kit';
import {
  eolMinutes,
  findEolSince,
  formatEolAge,
  formatEveTime,
  isEolStatus,
} from '@/hooks/Mapper/helpers/hpwhs/eolAge';
import { TimeStatus } from '@/hooks/Mapper/types';
import { useEolTimes } from './eolTimesStore';

type Props = { source: string; target: string; timeStatus: TimeStatus; className?: string };

export const EolTimer = ({ source, target, timeStatus, className }: Props) => {
  const { connections, now } = useEolTimes();
  if (!isEolStatus(timeStatus)) return null;

  const since = findEolSince(connections, source, target);
  const minutes = eolMinutes(since, now);
  if (since == null || minutes == null) return null;

  const age = formatEolAge(minutes);

  return (
    <WdTooltipWrapper
      content={`EOL for ${age}, since ${formatEveTime(since)} EVE time`}
      position={TooltipPosition.top}
      className={clsx(
        className,
        'pointer-events-auto rounded opacity-100 cursor-auto text-neutral-900 font-bold whitespace-nowrap',
        timeStatus === TimeStatus._1h ? 'bg-purple-400' : 'bg-purple-300',
      )}
    >
      {age}
    </WdTooltipWrapper>
  );
};
