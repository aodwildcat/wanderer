// hpwhs fork: warn before pasting signatures into a system your character isn't in.
// From Calmingstorm's fork (itself mirroring Pathfinder's check). Changed here: systems are
// found by id (the solar system id), because system updates from the server can arrive
// without static info, and names fall back to the system's own name. Also, a character
// shown offline still counts when none is online, because that flag can be wrong.
import { CharacterTypeRaw, SolarSystemRawType } from '@/hooks/Mapper/types';

export type SignaturePasteLocationWarning = {
  activeCharacterName: string;
  currentMapSystemId: string | null;
  currentSystemName: string;
  currentSolarSystemId: number;
  selectedMapSystemId: string;
  selectedSystemName: string;
};

export type SignaturePasteGuardInput = {
  characters: CharacterTypeRaw[];
  followingCharacterEveId: string | null;
  mainCharacterEveId: string | null;
  selectedMapSystemId: string | undefined;
  systems: SolarSystemRawType[];
  userCharacters: string[];
};

const getDisplayName = (system: SolarSystemRawType | undefined, solarSystemId: number | string): string => {
  if (!system) return `solar system ${solarSystemId}`;
  const canonical = system.system_static_info?.solar_system_name || system.name || `${solarSystemId}`;
  const alias = system.temporary_name;
  return alias && alias !== canonical ? `${alias} (${canonical})` : canonical;
};

const hasLocation = (c: CharacterTypeRaw) => c.location?.solar_system_id != null;

/**
 * The character whose location counts, among your characters with a known location:
 * online ones if any are online, otherwise all of them (the online flag isn't always
 * reliable, and you can't be pasting a fresh scan while logged out). From those, the
 * followed character, then the main; otherwise your only one. With several, nothing is guessed.
 */
export const getActiveCharacter = ({
  characters,
  followingCharacterEveId,
  mainCharacterEveId,
  userCharacters,
}: Omit<SignaturePasteGuardInput, 'selectedMapSystemId' | 'systems'>): CharacterTypeRaw | null => {
  const own = new Set(userCharacters);
  const located = characters.filter(c => own.has(c.eve_id) && hasLocation(c));
  const online = located.filter(c => c.online);
  const pool = online.length > 0 ? online : located;

  for (const id of [followingCharacterEveId, mainCharacterEveId]) {
    const c = id ? pool.find(x => x.eve_id === id) : undefined;
    if (c) return c;
  }
  return pool.length === 1 ? pool[0] : null;
};

/** A warning when the selected system isn't where your active character is; null otherwise or if unsure. */
export const getSignaturePasteLocationWarning = (
  input: SignaturePasteGuardInput,
): SignaturePasteLocationWarning | null => {
  const { selectedMapSystemId, systems } = input;
  if (!selectedMapSystemId) return null;

  const active = getActiveCharacter(input);
  const currentSolarSystemId = active?.location?.solar_system_id;
  if (!active || currentSolarSystemId == null) return null;
  if (`${currentSolarSystemId}` === `${selectedMapSystemId}`) return null;

  const selectedSystem = systems.find(s => s.id === `${selectedMapSystemId}`);
  const currentSystem = systems.find(s => s.id === `${currentSolarSystemId}`);

  return {
    activeCharacterName: active.name,
    currentMapSystemId: currentSystem?.id ?? null,
    currentSystemName: getDisplayName(currentSystem, currentSolarSystemId),
    currentSolarSystemId,
    selectedMapSystemId: `${selectedMapSystemId}`,
    selectedSystemName: getDisplayName(selectedSystem, selectedMapSystemId),
  };
};
