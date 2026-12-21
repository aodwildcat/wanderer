// hpwhs fork: widget for map managers and admins listing every character tracked on the map, with an
// untrack button (the same untrack as the map's Characters page). Tap the eye once to arm
// it, again within a few seconds to untrack. Shows who is online, with an "online only" toggle.
import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Widget } from '@/hooks/Mapper/components/mapInterface/components';
import { useMapCheckPermissions } from '@/hooks/Mapper/mapRootProvider/hooks/api';
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';
import { useToast } from '@/hooks/Mapper/ToastProvider.tsx';
import { OutCommand, UserPermission } from '@/hooks/Mapper/types';

export const TRACKED_LIST_EVENT = 'hpwhs_tracked_characters';
export const UNTRACK_EVENT = 'hpwhs_untrack_character';
const REFRESH_MS = 30_000;
const ARM_MS = 3_000;
const ONLINE_ONLY_KEY = 'hpwhs:trackedCharacters:onlineOnly';

export type TrackedCharacter = {
  id: string;
  eve_id: string;
  name: string;
  corporation_ticker?: string | null;
  alliance_ticker?: string | null;
  online?: boolean;
};

type ListReply = { allowed?: boolean; characters?: TrackedCharacter[]; error?: boolean } | undefined;
type UntrackReply = { ok?: boolean; reason?: string } | undefined;

const Row = ({ character, onUntrack }: { character: TrackedCharacter; onUntrack: (c: TrackedCharacter) => void }) => {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), ARM_MS);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <div className="flex items-center gap-2 px-2 py-1 hover:bg-stone-800/60 text-xs">
      <img
        className="w-5 h-5 shrink-0 rounded-sm"
        src={`https://images.evetech.net/characters/${character.eve_id}/portrait?size=32`}
        alt=""
      />
      <span className="flex-1 min-w-0 truncate text-stone-200">{character.name}</span>
      {character.corporation_ticker && (
        <span className="shrink-0 text-stone-400">[{character.corporation_ticker}]</span>
      )}
      {character.alliance_ticker && (
        <span className="shrink-0 text-stone-500">&lt;{character.alliance_ticker}&gt;</span>
      )}
      <span
        className={clsx(
          'shrink-0 w-14 flex items-center gap-1',
          character.online ? 'text-green-400' : 'text-stone-500',
        )}
      >
        <span
          className={clsx('w-2 h-2 rounded-full', character.online ? 'bg-green-500' : 'bg-stone-600')}
          aria-hidden
        />
        {character.online ? 'online' : 'offline'}
      </span>
      <button
        type="button"
        title={armed ? 'Tap again to untrack' : `Untrack ${character.name}`}
        aria-label={`Untrack ${character.name}`}
        onClick={() => (armed ? onUntrack(character) : setArmed(true))}
        className={clsx(
          'shrink-0 w-6 h-6 flex items-center justify-center rounded pi pi-eye-slash',
          armed ? 'bg-red-800 text-white' : 'text-stone-400 hover:text-red-400',
        )}
      />
    </div>
  );
};

export const TrackedCharactersContent = () => {
  const { outCommand } = useMapRootState();
  const { show } = useToast();
  const [characters, setCharacters] = useState<TrackedCharacter[] | null>(null);
  const [allowed, setAllowed] = useState(true);
  const [onlineOnly, setOnlineOnly] = useState(() => localStorage.getItem(ONLINE_ONLY_KEY) === 'true');
  const toggleOnlineOnly = useCallback(() => {
    setOnlineOnly(prev => {
      localStorage.setItem(ONLINE_ONLY_KEY, String(!prev));
      return !prev;
    });
  }, []);
  const outRef = useRef(outCommand);
  outRef.current = outCommand;

  const load = useCallback(async () => {
    try {
      const res = await outRef.current<ListReply>({ type: TRACKED_LIST_EVENT as OutCommand, data: {} });
      setAllowed(res?.allowed !== false);
      setCharacters(res?.characters ?? []);
    } catch {
      setCharacters(prev => prev ?? []);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const untrack = useCallback(
    async (c: TrackedCharacter) => {
      const res = await outRef
        .current<UntrackReply>({ type: UNTRACK_EVENT as OutCommand, data: { character_id: c.id } })
        .catch(() => undefined);
      if (res?.ok) {
        setCharacters(prev => (prev ?? []).filter(x => x.id !== c.id));
        show({ severity: 'success', summary: 'Untracked', detail: c.name, life: 2500 });
      } else {
        show({ severity: 'error', summary: 'Could not untrack', detail: c.name, life: 4000 });
      }
      load();
    },
    [load, show],
  );

  if (!allowed) {
    return <div className="p-2 text-xs text-stone-400">Only map managers and admins can use this.</div>;
  }
  if (characters === null) {
    return <div className="p-2 text-xs text-stone-400">Loading…</div>;
  }
  if (characters.length === 0) {
    return <div className="p-2 text-xs text-stone-400">No characters are tracked on this map.</div>;
  }

  const onlineCount = characters.filter(c => c.online).length;
  const shown = onlineOnly ? characters.filter(c => c.online) : characters;

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 px-2 py-1 border-b border-stone-800 text-xs">
        <button
          type="button"
          onClick={toggleOnlineOnly}
          aria-pressed={onlineOnly}
          title={onlineOnly ? 'Showing online characters only. Click to show everyone.' : 'Show online characters only'}
          className={clsx(
            'px-2 py-0.5 rounded border',
            onlineOnly
              ? 'border-green-700 bg-green-900/40 text-green-300'
              : 'border-stone-700 text-stone-400 hover:text-stone-200',
          )}
        >
          Online only
        </button>
        <span className="text-stone-500">
          {onlineCount} of {characters.length} online
        </span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
        {shown.length === 0 ? (
          <div className="p-2 text-stone-400 text-xs">No tracked characters are online.</div>
        ) : (
          shown.map(c => <Row key={c.id} character={c} onUntrack={untrack} />)
        )}
      </div>
    </div>
  );
};

export const TrackedCharactersWidget = () => {
  const isManager = useMapCheckPermissions([UserPermission.MANAGE_MAP]);

  return (
    <Widget label={<span className="text-xs text-stone-400">Tracked Characters</span>}>
      {isManager ? (
        <TrackedCharactersContent />
      ) : (
        <div className="p-2 text-xs text-stone-400">Only map managers and admins can use this.</div>
      )}
    </Widget>
  );
};
