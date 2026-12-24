// hpwhs fork: Skyhooks widget. Click a nullsec system on the map to list the raidable skyhooks
// within N stargate jumps (N set in the header, 5 by default), with the bridge's value estimates.
// Data: Wanderer's server asks the bridge (mapbridge) and adds the jump counts.
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Widget } from '@/hooks/Mapper/components/mapInterface/components';
import { SECURITY_FOREGROUND_CLASSES } from '@/hooks/Mapper/components/map/constants.ts';
import { usePlainTableColumns } from '@/hooks/Mapper/components/hpwhs/resizableColumns/useColumnWidths';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { getSystemStaticInfo } from '@/hooks/Mapper/mapRootProvider/hooks/useLoadSystemStatic';
import { OutCommand } from '@/hooks/Mapper/types';

import {
  ageText,
  bridgeNow,
  formatIsk,
  reagentShort,
  securityKey,
  Skyhook,
  SkyhookSortKey,
  sortSkyhooks,
  windowState,
} from './skyhooksHelpers';

const EVENT = 'hpwhs_skyhooks';
const REFRESH_MS = 120_000;
const RADIUS_KEY = 'hpwhs:skyhooks:radius';
const DEFAULT_RADIUS = 5;
const MAX_RADIUS = 10;
const NULLSEC_CLASS = 9;

type Reply =
  | {
      ok?: boolean;
      reason?: string;
      ready?: boolean;
      origin_nullsec?: boolean;
      skyhooks?: Skyhook[];
      as_of?: string | null;
      generated_at?: string;
    }
  | undefined;

const REASONS: Record<string, string> = {
  not_configured: 'Skyhook data is not set up on this server yet.',
  unreachable: 'Could not reach the bridge for skyhook data. Trying again shortly.',
  bad_response: 'The bridge gave an unexpected answer. Trying again shortly.',
  refused:
    'The skyhook bridge no longer accepts this server. A server admin can check it under Admin, Skyhooks Bridge.',
  url_private: 'The skyhook bridge address is not allowed. A server admin can fix it under Admin, Skyhooks Bridge.',
};

const loadRadius = () => {
  const n = Number(localStorage.getItem(RADIUS_KEY));
  return Number.isInteger(n) && n >= 1 && n <= MAX_RADIUS ? n : DEFAULT_RADIUS;
};

type Columns = ReturnType<typeof usePlainTableColumns>;

const HeaderCell = ({
  col,
  columns,
  label,
  sortKey,
  sort,
  onSort,
  className,
  title,
}: {
  col: string;
  columns: Columns;
  label: string;
  sortKey?: SkyhookSortKey;
  sort: { key: SkyhookSortKey; desc: boolean };
  onSort: (k: SkyhookSortKey) => void;
  className?: string;
  title?: string;
}) => (
  <th
    {...columns.thProps(col)}
    title={title}
    className={clsx(
      'px-1 py-1 font-normal text-left select-none whitespace-nowrap',
      sortKey && 'cursor-pointer',
      className,
    )}
    onClick={sortKey ? () => onSort(sortKey) : undefined}
  >
    {label}
    {sortKey && sort.key === sortKey && (
      <i className={clsx('pi ml-1 text-[9px]', sort.desc ? 'pi-sort-amount-down' : 'pi-sort-amount-up-alt')} />
    )}
    {columns.handle(col)}
  </th>
);

const COLUMNS = ['jumps', 'system', 'planet', 'type', 'window', 'est', 'max', 'raid', 'sov'];

export const SkyhooksContent = ({ radius }: { radius: number }) => {
  const {
    outCommand,
    data: { selectedSystems },
  } = useMapRootState();
  const outRef = useRef(outCommand);
  outRef.current = outCommand;

  const systemId = selectedSystems.length === 1 ? selectedSystems[0] : undefined;
  const info = systemId ? getSystemStaticInfo(systemId) : undefined;
  const isNullsec = info?.system_class === NULLSEC_CLASS;

  const [reply, setReply] = useState<{ data: Reply; receivedAt: number; key: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [sort, setSort] = useState<{ key: SkyhookSortKey; desc: boolean }>({ key: 'jumps', desc: false });
  const columns = usePlainTableColumns('skyhooks');

  const key = `${systemId}:${radius}`;

  const load = useCallback(async () => {
    if (!systemId || !isNullsec) return;
    setLoading(true);
    try {
      const data = await outRef.current<Reply>({
        type: EVENT as OutCommand,
        data: { system_id: systemId, radius },
      });
      setReply({ data, receivedAt: Date.now(), key: `${systemId}:${radius}` });
    } catch {
      setReply({ data: { ok: false, reason: 'unreachable' }, receivedAt: Date.now(), key: `${systemId}:${radius}` });
    } finally {
      setLoading(false);
    }
  }, [systemId, isNullsec, radius]);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const current = reply?.key === key ? reply : null;
  const clock = current ? bridgeNow(current.data?.generated_at, current.receivedAt, now) : now;
  const rows = useMemo(
    () => sortSkyhooks(current?.data?.skyhooks ?? [], sort.key, sort.desc, clock),
    [current, sort, clock],
  );

  const onSort = useCallback(
    (k: SkyhookSortKey) =>
      setSort(prev => (prev.key === k ? { key: k, desc: !prev.desc } : { key: k, desc: k === 'est' || k === 'max' })),
    [],
  );

  const message = (text: string) => <div className="p-2 text-stone-400">{text}</div>;

  let body;
  if (!systemId) body = message('Click a nullsec system on the map to see the skyhooks near it.');
  else if (!info) body = message('Loading…');
  else if (!isNullsec) body = message(`${info.solar_system_name} is not nullsec. Click a nullsec system.`);
  else if (!current) body = message('Loading…');
  else if (!current.data?.ok)
    body = message(REASONS[current.data?.reason ?? ''] ?? 'Could not load skyhooks. Trying again shortly.');
  else if (rows.length === 0)
    body = message(
      `No raidable skyhooks within ${radius} jump${radius === 1 ? '' : 's'} of ${info.solar_system_name}.`,
    );
  else
    body = (
      <div className="flex-1 overflow-auto custom-scrollbar">
        <table {...columns.tableProps(COLUMNS, 'w-full border-collapse')}>
          <thead className="sticky top-0 bg-stone-900 text-stone-500 z-[1]">
            <tr>
              <HeaderCell
                col="jumps"
                columns={columns}
                label="j"
                title="Jumps"
                sortKey="jumps"
                sort={sort}
                onSort={onSort}
              />
              <HeaderCell col="system" columns={columns} label="system" sortKey="system" sort={sort} onSort={onSort} />
              <HeaderCell col="planet" columns={columns} label="planet" sort={sort} onSort={onSort} />
              <HeaderCell col="type" columns={columns} label="type" sort={sort} onSort={onSort} />
              <HeaderCell
                col="window"
                columns={columns}
                label="raid window"
                sortKey="window"
                sort={sort}
                onSort={onSort}
              />
              <HeaderCell
                col="est"
                columns={columns}
                label="est."
                title="Estimated value in the skyhook now (≥ means at least: no raid seen since tracking began)"
                sortKey="est"
                sort={sort}
                onSort={onSort}
                className="text-right"
              />
              <HeaderCell
                col="max"
                columns={columns}
                label="max"
                title="Value when full"
                sortKey="max"
                sort={sort}
                onSort={onSort}
                className="text-right"
              />
              <HeaderCell col="raid" columns={columns} label="last raid" sort={sort} onSort={onSort} />
              <HeaderCell col="sov" columns={columns} label="sov" sort={sort} onSort={onSort} />
            </tr>
          </thead>
          <tbody>
            {rows.map(s => {
              const w = windowState(s, clock);
              return (
                <tr key={`${s.planet}-${s.start}`} className="border-t border-stone-800 hover:bg-stone-800/60">
                  <td className="px-1 py-1 text-stone-300">{s.jumps}</td>
                  <td className="px-1 py-1 whitespace-nowrap" title={s.region}>
                    <span className={clsx('font-bold mr-1', SECURITY_FOREGROUND_CLASSES[securityKey(s.security)])}>
                      {securityKey(s.security)}
                    </span>
                    <span className="text-stone-200">{s.system}</span>
                  </td>
                  <td className="px-1 py-1 whitespace-nowrap text-stone-300">{s.planet}</td>
                  <td className="px-1 py-1 whitespace-nowrap text-stone-400" title={s.reagent}>
                    {reagentShort(s.reagent)}
                  </td>
                  <td
                    className={clsx(
                      'px-1 py-1 whitespace-nowrap',
                      w.kind === 'open' ? 'text-green-400' : w.kind === 'soon' ? 'text-amber-300' : 'text-stone-500',
                    )}
                  >
                    {w.text}
                  </td>
                  <td className="px-1 py-1 whitespace-nowrap text-right text-stone-100 font-bold">
                    {s.est_value !== null && s.est_value !== undefined && (s.est_exact ? '' : '≥ ')}
                    {formatIsk(s.est_value)}
                  </td>
                  <td className="px-1 py-1 whitespace-nowrap text-right text-stone-400">{formatIsk(s.max_value)}</td>
                  <td
                    className="px-1 py-1 whitespace-nowrap text-stone-400"
                    title={s.raids ? `${s.raids} raid${s.raids === 1 ? '' : 's'} seen` : 'No raid seen'}
                  >
                    {ageText(s.last_raid, clock) || '–'}
                  </td>
                  <td className="px-1 py-1 whitespace-nowrap text-stone-400">{s.sov}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );

  return (
    <div className="h-full flex flex-col text-xs">
      {isNullsec && info && (
        <div className="px-2 py-1 border-b border-stone-800 text-stone-500 flex items-center gap-2">
          <span>
            Near <span className="text-stone-300">{info.solar_system_name}</span>
          </span>
          {current?.data?.ok && <span>· {rows.length} skyhooks</span>}
          {current?.data?.as_of && <span>· data {ageText(current.data.as_of, clock)}</span>}
          {loading && <i className="pi pi-spin pi-spinner text-[10px]" />}
        </div>
      )}
      {body}
    </div>
  );
};

export const SkyhooksWidget = () => {
  const [radius, setRadius] = useState(loadRadius);

  const changeRadius = (n: number) => {
    const v = Math.min(MAX_RADIUS, Math.max(1, Math.round(n) || DEFAULT_RADIUS));
    setRadius(v);
    localStorage.setItem(RADIUS_KEY, String(v));
  };

  return (
    <Widget
      label={
        <div className="flex items-center gap-2 w-full">
          <span className="text-xs text-stone-400">Skyhooks</span>
          <label className="flex items-center gap-1 text-[11px] text-stone-500" title="How far to look, in jumps">
            within
            <input
              type="number"
              min={1}
              max={MAX_RADIUS}
              value={radius}
              onChange={e => changeRadius(Number(e.target.value))}
              onMouseDown={e => e.stopPropagation()}
              className="w-10 px-1 py-0 bg-stone-900 border border-stone-700 rounded text-stone-200 text-[11px]"
            />
            jumps
          </label>
        </div>
      }
    >
      <SkyhooksContent radius={radius} />
    </Widget>
  );
};
