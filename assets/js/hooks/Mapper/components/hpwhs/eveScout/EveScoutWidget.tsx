// hpwhs fork: Thera and Turnur widgets. Lists the hub's current connections from EVE-Scout
// (security, system, region, both signatures, size, wormhole type and time left), in the
// map's own colours. The server keeps EVE-Scout's answer for a minute; this asks again
// every minute while the widget is open.
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Widget } from '@/hooks/Mapper/components/mapInterface/components';
import {
  SECURITY_FOREGROUND_CLASSES,
  SHIP_SIZES_DESCRIPTION,
  SHIP_SIZES_NAMES_SHORT,
  WORMHOLE_CLASS_STYLES,
  WORMHOLES_ADDITIONAL_INFO,
} from '@/hooks/Mapper/components/map/constants.ts';
import { usePlainTableColumns } from '@/hooks/Mapper/components/hpwhs/resizableColumns/useColumnWidths';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { OutCommand, ShipSizeStatus } from '@/hooks/Mapper/types';

import { EveScoutConnection, EveScoutHub, SortKey, hoursLeft, sortConnections } from './eveScoutHelpers';

export const EVE_SCOUT_EVENT = 'hpwhs_eve_scout';
const REFRESH_MS = 60_000;
const NARROW_PX = 460;

type Reply = { ok?: boolean; connections?: EveScoutConnection[]; reason?: string } | undefined;

const HUB_NAMES: Record<EveScoutHub, string> = { thera: 'Thera', turnur: 'Turnur' };

const sigShort = (sig?: string | null) => (sig ? sig.slice(0, 3) : '');

const TypeCell = ({ whType }: { whType: string }) => {
  const {
    data: { wormholesData },
  } = useMapRootState();
  const dest = wormholesData[whType]?.dest;
  const info = dest?.length === 1 ? WORMHOLES_ADDITIONAL_INFO[dest[0]] : undefined;
  const style = info ? WORMHOLE_CLASS_STYLES[info.wormholeClassID] : '';

  return (
    <span className="whitespace-nowrap">
      <span className="text-stone-400">{whType}</span>
      {info && (
        <>
          <span className="text-stone-500"> → </span>
          <span className={clsx('font-bold', style)}>{info.shortName}</span>
        </>
      )}
    </span>
  );
};

const TimeCell = ({ expiresAt, now }: { expiresAt: string; now: number }) => {
  const h = hoursLeft(expiresAt, now);
  if (h === null) return <span />;
  return (
    <span
      className={clsx('whitespace-nowrap', h < 4 ? 'font-bold' : 'text-stone-400')}
      style={h < 4 ? { color: 'var(--rf-edge-time-eol, #a855f7)' } : undefined}
      title={new Date(expiresAt).toLocaleString()}
    >
      {h < 1 ? '< 1h' : `< ${Math.ceil(h)}h`}
    </span>
  );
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
  sortKey?: SortKey;
  sort: { key: SortKey; desc: boolean };
  onSort: (k: SortKey) => void;
  className?: string;
  title?: string;
}) => (
  <th
    {...columns.thProps(col)}
    title={title}
    className={clsx('px-1 py-1 font-normal text-left select-none', sortKey && 'cursor-pointer', className)}
    onClick={sortKey ? () => onSort(sortKey) : undefined}
  >
    {label}
    {sortKey && sort.key === sortKey && (
      <i className={clsx('pi ml-1 text-[9px]', sort.desc ? 'pi-sort-amount-down' : 'pi-sort-amount-up-alt')} />
    )}
    {columns.handle(col)}
  </th>
);

export const EveScoutContent = ({ hub }: { hub: EveScoutHub }) => {
  const { outCommand } = useMapRootState();
  const outRef = useRef(outCommand);
  outRef.current = outCommand;

  const [connections, setConnections] = useState<EveScoutConnection[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'time', desc: true });
  const [narrow, setNarrow] = useState(false);
  const columns = usePlainTableColumns(`eveScout-${hub}`);
  const boxRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await outRef.current<Reply>({ type: EVE_SCOUT_EVENT as OutCommand, data: { hub } });
      if (res?.ok) {
        setConnections(res.connections ?? []);
        setFailed(false);
      } else {
        setFailed(true);
        setConnections(prev => prev ?? []);
      }
    } catch {
      setFailed(true);
      setConnections(prev => prev ?? []);
    }
    setNow(Date.now());
  }, [hub]);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < NARROW_PX));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rows = useMemo(() => sortConnections(connections ?? [], sort.key, sort.desc, now), [connections, sort, now]);

  const onSort = useCallback(
    (key: SortKey) => setSort(prev => (prev.key === key ? { key, desc: !prev.desc } : { key, desc: key === 'time' })),
    [],
  );

  const hubName = HUB_NAMES[hub];

  return (
    <div ref={boxRef} className="h-full flex flex-col text-xs">
      {failed && <div className="px-2 py-1 text-stone-400">Could not reach EVE-Scout. Trying again in a minute.</div>}
      {connections === null ? (
        <div className="p-2 text-stone-400">Loading…</div>
      ) : rows.length === 0 && !failed ? (
        <div className="p-2 text-stone-400">EVE-Scout lists no {hubName} connections right now.</div>
      ) : (
        <div className="flex-1 overflow-auto custom-scrollbar">
          <table
            {...columns.tableProps(
              ['sec', 'system', ...(narrow ? [] : ['region']), 'hubSig', 'size', 'sig', 'type', 'left'],
              'w-full border-collapse',
            )}
          >
            <thead className="sticky top-0 bg-stone-900 text-stone-500 z-[1]">
              <tr>
                <HeaderCell col="sec" columns={columns} label="sec" sortKey="security" sort={sort} onSort={onSort} />
                <HeaderCell
                  col="system"
                  columns={columns}
                  label="system"
                  sortKey="system"
                  sort={sort}
                  onSort={onSort}
                />
                {!narrow && (
                  <HeaderCell
                    col="region"
                    columns={columns}
                    label="region"
                    sortKey="region"
                    sort={sort}
                    onSort={onSort}
                  />
                )}
                <HeaderCell
                  col="hubSig"
                  columns={columns}
                  label={hubName}
                  title={`Signature in ${hubName}`}
                  sort={sort}
                  onSort={onSort}
                />
                <HeaderCell col="size" columns={columns} label="size" sort={sort} onSort={onSort} />
                <HeaderCell
                  col="sig"
                  columns={columns}
                  label="sig"
                  title="Signature in the system"
                  sort={sort}
                  onSort={onSort}
                />
                <HeaderCell col="type" columns={columns} label="type" sort={sort} onSort={onSort} />
                <HeaderCell
                  col="left"
                  columns={columns}
                  label="left"
                  sortKey="time"
                  sort={sort}
                  onSort={onSort}
                  className="text-right"
                />
              </tr>
            </thead>
            <tbody>
              {rows.map(c => (
                <tr key={c.id} className="border-t border-stone-800 hover:bg-stone-800/60">
                  <td className={clsx('px-1 py-1 font-bold', SECURITY_FOREGROUND_CLASSES[c.security ?? ''])}>
                    {c.security ?? ''}
                  </td>
                  <td className="px-1 py-1 text-stone-200 whitespace-nowrap">{c.system_name}</td>
                  {!narrow && <td className="px-1 py-1 text-stone-400 whitespace-nowrap">{c.region_name}</td>}
                  <td className="px-1 py-1 text-stone-300" title={c.hub_signature ?? ''}>
                    {sigShort(c.hub_signature)}
                  </td>
                  <td className="px-1 py-1">
                    {c.ship_size !== null && c.ship_size !== undefined && (
                      <span
                        className="px-1 rounded bg-stone-700 text-stone-200"
                        title={SHIP_SIZES_DESCRIPTION[c.ship_size as ShipSizeStatus]}
                      >
                        {SHIP_SIZES_NAMES_SHORT[c.ship_size as ShipSizeStatus]}
                      </span>
                    )}
                  </td>
                  <td className="px-1 py-1 text-stone-300" title={c.system_signature ?? ''}>
                    {sigShort(c.system_signature)}
                  </td>
                  <td className="px-1 py-1">{c.wh_type && <TypeCell whType={c.wh_type} />}</td>
                  <td className="px-1 py-1 text-right">
                    <TimeCell expiresAt={c.expires_at} now={now} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const EveScoutWidget = ({ hub }: { hub: EveScoutHub }) => (
  <Widget
    label={
      <div className="flex items-center gap-2 w-full">
        <span className="text-xs text-stone-400">{HUB_NAMES[hub]} Connections</span>
        <a
          className="text-[10px] text-stone-500 hover:text-stone-300"
          href="https://www.eve-scout.com/"
          target="_blank"
          rel="noreferrer"
        >
          eve-scout.com
        </a>
      </div>
    }
  >
    <EveScoutContent hub={hub} />
  </Widget>
);
