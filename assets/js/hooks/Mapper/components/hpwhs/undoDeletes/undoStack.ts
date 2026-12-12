// hpwhs fork: the deletions this browser tab made on the current map, newest last, so
// Ctrl+Z can bring them back. Idea and approach from z4nr34l's fork.
import { SolarSystemConnection, SolarSystemRawType } from '@/hooks/Mapper/types';

export type UndoEntry = {
  // what was removed, captured before the delete goes to the server
  systems: SolarSystemRawType[];
  connections: SolarSystemConnection[];
};

// Only the recent past: "the thing I just removed".
export const UNDO_LIMIT = 20;

let stack: UndoEntry[] = [];

export const pushUndoEntry = (entry: UndoEntry) => {
  if (entry.systems.length === 0 && entry.connections.length === 0) return;
  stack = [...stack, entry].slice(-UNDO_LIMIT);
};

export const popUndoEntry = (): UndoEntry | undefined => {
  const entry = stack[stack.length - 1];
  stack = stack.slice(0, -1);
  return entry;
};

/** Forget everything, e.g. when another map is opened. */
export const clearUndoStack = () => {
  stack = [];
};

export const undoStackSize = () => stack.length;

/** Snapshot of systems being deleted, with every connection that touches them. */
export const snapshotSystems = (
  systemIds: string[],
  systems: SolarSystemRawType[],
  connections: SolarSystemConnection[],
): UndoEntry => ({
  systems: systems.filter(s => systemIds.includes(s.id)),
  connections: connections.filter(c => systemIds.includes(c.source) || systemIds.includes(c.target)),
});

/** What to send to the server's paste path to recreate an entry. */
export const toPastePayload = (entry: UndoEntry) => ({
  systems: entry.systems.map(({ position, ...rest }) => ({
    ...rest,
    position: { x: Math.round(position.x), y: Math.round(position.y) },
  })),
  connections: entry.connections,
});
