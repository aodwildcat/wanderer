import { SolarSystemConnection, SolarSystemRawType } from '@/hooks/Mapper/types';
import {
  clearUndoStack,
  popUndoEntry,
  pushUndoEntry,
  snapshotSystems,
  toPastePayload,
  UNDO_LIMIT,
  undoStackSize,
} from './undoStack';

const system = (id: string, x = 10.4, y = 20.6) =>
  ({ id, position: { x, y }, name: `S${id}`, temporary_name: 't', tag: 'g' }) as unknown as SolarSystemRawType;
const conn = (source: string, target: string) =>
  ({ id: `${source}_${target}`, source, target, time_status: 1, mass_status: 2 }) as unknown as SolarSystemConnection;

beforeEach(clearUndoStack);

describe('undo deletes', () => {
  it('snapshots deleted systems with every connection touching them', () => {
    const systems = [system('1'), system('2'), system('3')];
    const connections = [conn('1', '2'), conn('2', '3'), conn('3', '4')];
    const entry = snapshotSystems(['2'], systems, connections);
    expect(entry.systems.map(s => s.id)).toEqual(['2']);
    expect(entry.connections.map(c => c.id)).toEqual(['1_2', '2_3']);
  });

  it('gives back the newest deletion first', () => {
    pushUndoEntry({ systems: [system('1')], connections: [] });
    pushUndoEntry({ systems: [], connections: [conn('1', '2')] });
    expect(popUndoEntry()?.connections[0].id).toBe('1_2');
    expect(popUndoEntry()?.systems[0].id).toBe('1');
    expect(popUndoEntry()).toBeUndefined();
  });

  it('ignores empty deletions and keeps only the last few', () => {
    pushUndoEntry({ systems: [], connections: [] });
    expect(undoStackSize()).toBe(0);
    for (let i = 0; i < UNDO_LIMIT + 5; i++) pushUndoEntry({ systems: [system(`${i}`)], connections: [] });
    expect(undoStackSize()).toBe(UNDO_LIMIT);
    expect(popUndoEntry()?.systems[0].id).toBe(`${UNDO_LIMIT + 4}`);
  });

  it('can be cleared when another map opens', () => {
    pushUndoEntry({ systems: [system('1')], connections: [] });
    clearUndoStack();
    expect(popUndoEntry()).toBeUndefined();
  });

  it('builds the paste payload with whole-number positions and all system fields', () => {
    const payload = toPastePayload({ systems: [system('7')], connections: [conn('7', '8')] });
    expect(payload.systems[0]).toMatchObject({ id: '7', position: { x: 10, y: 21 }, name: 'S7', temporary_name: 't' });
    expect(payload.connections[0]).toMatchObject({ source: '7', target: '8', time_status: 1, mass_status: 2 });
  });
});
