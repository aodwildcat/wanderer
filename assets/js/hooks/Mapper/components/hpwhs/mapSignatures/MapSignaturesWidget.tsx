// hpwhs fork: "Map Signatures" widget. Lists every signature on the map with the system it is in
// (J-code and temporary name), filtered by group (gas, relic, data, ore, combat, wormhole,
// unscanned) and a search box, sortable by column. Click a row to select that system on the map.
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Widget } from '@/hooks/Mapper/components/mapInterface/components';
import { GROUPS, GROUPS_LIST } from '@/hooks/Mapper/components/mapInterface/widgets/SystemSignatures/constants.ts';
import { getSystemClassStyles } from '@/hooks/Mapper/components/map/helpers';
import { emitMapEvent } from '@/hooks/Mapper/events';
import { usePlainTableColumns } from '@/hooks/Mapper/components/hpwhs/resizableColumns/useColumnWidths';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { Commands, OutCommand } from '@/hooks/Mapper/types';

import {
  MapSignature,
  MapSignatureRow,
  SigSortKey,
  displayName,
  filterSignatures,
  formatAge,
  groupOf,
  sortSignatures,
} from './mapSignaturesHelpers';

export const MAP_SIGNATURES_EVENT = 'hpwhs_map_signatures';
const REFRESH_MS = 20_000;
const STORE_KEY = 'hpwhs:mapSignatures:v1';

type Reply = { loaded?: boolean; signatures?: MapSignature[] } | undefined;
type Stored = { groups: string[]; sort: { key: SigSortKey; desc: boolean } };

const GROUP_LABELS: Record<string, string> = {
  'Gas Site': 'Gas',
  'Relic Site': 'Relic',
  'Data Site': 'Data',
  'Ore Site': 'Ore',
  'Combat Site': 'Combat',
  Wormhole: 'Wormhole',
  'Cosmic Signature': 'Unscanned',
};

const DEFAULTS: Stored = { groups: [...GROUPS_LIST], sort: { key: 'system', desc: false } };

const loadStored = (): Stored => {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return DEFAULTS;
    const v = JSON.parse(raw);
    return {
      groups: Array.isArray(v.groups) ? v.groups : DEFAULTS.groups,
      sort: v.sort?.key ? v.sort : DEFAULTS.sort,
    };
  } catch {
    return DEFAULTS;
  }
};

const GroupIcon = ({ group }: { group: string }) => {
  const g = GROUPS[group as keyof typeof GROUPS];
  if (!g) return null;
  return <img src={g.icon} width={g.w} height={g.h} alt="" className="inline-block" />;
};

const HeaderCell = ({
  columns,
  label,
  sortKey,
  sort,
  onSort,
  className,
}: {
  columns: ReturnType<typeof usePlainTableColumns>;
  label: string;
  sortKey: SigSortKey;
  sort: { key: SigSortKey; desc: boolean };
  onSort: (k: SigSortKey) => void;
  className?: string;
}) => (
  <th
    {...columns.thProps(sortKey)}
    className={clsx('px-1 py-1 font-normal text-left select-none cursor-pointer whitespace-nowrap', className)}
    onClick={() => onSort(sortKey)}
  >
    {label}
    {sort.key === sortKey && (
      <i className={clsx('pi ml-1 text-[9px]', sort.desc ? 'pi-sort-amount-down' : 'pi-sort-amount-up-alt')} />
    )}
    {columns.handle(sortKey)}
  </th>
);

export const MapSignaturesContent = () => {
  const {
    outCommand,
    data: { systems },
  } = useMapRootState();
  const outRef = useRef(outCommand);
  outRef.current = outCommand;

  const [signatures, setSignatures] = useState<MapSignature[] | null>(null);
  const [stored, setStored] = useState<Stored>(loadStored);
  const [search, setSearch] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const columns = usePlainTableColumns('mapSignatures');

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(stored));
    } catch {
      // storage unavailable: settings just won't be remembered
    }
  }, [stored]);

  const load = useCallback(async () => {
    try {
      const res = await outRef.current<Reply>({ type: MAP_SIGNATURES_EVENT as OutCommand, data: {} });
      if (res?.loaded) setSignatures(res.signatures ?? []);
      else setSignatures(prev => prev ?? []);
    } catch {
      setSignatures(prev => prev ?? []);
    }
    setNow(Date.now());
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  // Add each system's name, class colour and temporary name from the map the browser already has.
  const systemInfo = useMemo(() => {
    const m = new Map<string, { name: string; temp: string; style: string }>();
    for (const s of systems) {
      const st = s.system_static_info;
      m.set(s.id, {
        name: st?.solar_system_name ?? s.id,
        temp: s.temporary_name?.trim() ?? '',
        style: st ? getSystemClassStyles({ systemClass: st.system_class, security: st.security }) : '',
      });
    }
    return m;
  }, [systems]);

  const rows: MapSignatureRow[] = useMemo(
    () =>
      (signatures ?? [])
        .filter(s => systemInfo.has(String(s.solar_system_id)))
        .map(s => {
          const info = systemInfo.get(String(s.solar_system_id))!;
          return { ...s, systemName: info.name, tempName: info.temp };
        }),
    [signatures, systemInfo],
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of rows) c[groupOf(r)] = (c[groupOf(r)] ?? 0) + 1;
    return c;
  }, [rows]);

  const shown = useMemo(
    () => sortSignatures(filterSignatures(rows, stored.groups, search), stored.sort.key, stored.sort.desc, now),
    [rows, stored, search, now],
  );

  const toggleGroup = useCallback((group: string, only: boolean) => {
    setStored(prev => {
      if (only) return { ...prev, groups: [group] };
      const has = prev.groups.includes(group);
      return { ...prev, groups: has ? prev.groups.filter(g => g !== group) : [...prev.groups, group] };
    });
  }, []);

  const onSort = useCallback(
    (key: SigSortKey) =>
      setStored(prev => ({
        ...prev,
        sort: prev.sort.key === key ? { key, desc: !prev.sort.desc } : { key, desc: false },
      })),
    [],
  );

  const goTo = useCallback((solarSystemId: number) => {
    const id = String(solarSystemId);
    emitMapEvent({ name: Commands.selectSystems, data: { systems: [id] } });
    emitMapEvent({ name: Commands.centerSystem, data: id });
  }, []);

  const allOn = stored.groups.length === GROUPS_LIST.length;

  return (
    <div className="h-full flex flex-col text-xs">
      <div className="flex flex-wrap items-center gap-1 px-1 py-1 border-b border-stone-800">
        {GROUPS_LIST.map(g => {
          const on = stored.groups.includes(g);
          return (
            <button
              key={g}
              type="button"
              title={`${g}: click to show or hide, double-click to show only this`}
              onClick={() => toggleGroup(g, false)}
              onDoubleClick={() => toggleGroup(g, true)}
              className={clsx(
                'flex items-center gap-1 px-1.5 py-0.5 rounded border',
                on ? 'border-stone-500 bg-stone-700 text-stone-100' : 'border-stone-800 text-stone-500',
              )}
            >
              <GroupIcon group={g} />
              {GROUP_LABELS[g] ?? g}
              <span className="text-stone-400">{counts[g] ?? 0}</span>
            </button>
          );
        })}
        <button
          type="button"
          className="px-1.5 py-0.5 rounded text-stone-400 hover:text-stone-200"
          onClick={() => setStored(prev => ({ ...prev, groups: allOn ? [] : [...GROUPS_LIST] }))}
        >
          {allOn ? 'None' : 'All'}
        </button>
        <input
          className="ml-auto min-w-[90px] flex-1 max-w-[180px] bg-stone-900 border border-stone-700 rounded px-1.5 py-0.5 text-stone-200"
          placeholder="Search…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {signatures === null ? (
        <div className="p-2 text-stone-400">Loading…</div>
      ) : shown.length === 0 ? (
        <div className="p-2 text-stone-400">No signatures match.</div>
      ) : (
        <div className="flex-1 overflow-auto custom-scrollbar">
          <table {...columns.tableProps(['system', 'group', 'id', 'name', 'age'], 'w-full border-collapse')}>
            <thead className="sticky top-0 bg-stone-900 text-stone-500 z-[1]">
              <tr>
                <HeaderCell columns={columns} label="system" sortKey="system" sort={stored.sort} onSort={onSort} />
                <HeaderCell columns={columns} label="group" sortKey="group" sort={stored.sort} onSort={onSort} />
                <HeaderCell columns={columns} label="id" sortKey="id" sort={stored.sort} onSort={onSort} />
                <HeaderCell columns={columns} label="name" sortKey="name" sort={stored.sort} onSort={onSort} />
                <HeaderCell
                  columns={columns}
                  label="updated"
                  sortKey="age"
                  sort={stored.sort}
                  onSort={onSort}
                  className="text-right"
                />
              </tr>
            </thead>
            <tbody>
              {shown.map(r => {
                const info = systemInfo.get(String(r.solar_system_id));
                const group = groupOf(r);
                return (
                  <tr
                    key={`${r.solar_system_id}-${r.eve_id}`}
                    className="border-t border-stone-800 hover:bg-stone-800/60 cursor-pointer"
                    onClick={() => goTo(r.solar_system_id)}
                    title="Select this system on the map"
                  >
                    <td className="px-1 py-1 whitespace-nowrap">
                      {r.tempName && <span className="mr-1 font-bold text-stone-200">{r.tempName}</span>}
                      <span className={clsx(info?.style)}>{r.systemName}</span>
                    </td>
                    <td className="px-1 py-1 whitespace-nowrap text-stone-400">
                      <span className="inline-flex items-center gap-1">
                        <GroupIcon group={group} />
                        {GROUP_LABELS[group] ?? group}
                      </span>
                    </td>
                    <td className="px-1 py-1 whitespace-nowrap text-stone-300">{r.eve_id}</td>
                    <td className="px-1 py-1 text-stone-200">{displayName(r)}</td>
                    <td className="px-1 py-1 text-right whitespace-nowrap text-stone-400">
                      {formatAge(r.updated_at, now)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const MapSignaturesWidget = () => (
  <Widget label={<span className="text-xs text-stone-400">Map Signatures</span>}>
    <MapSignaturesContent />
  </Widget>
);
