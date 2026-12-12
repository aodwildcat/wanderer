// Adapted from Calmingstorm's tests for the same check.
import { CharacterTypeRaw, SolarSystemRawType } from '@/hooks/Mapper/types';
import { getSignaturePasteLocationWarning } from './signaturePasteGuard';

const makeSystem = (solarSystemId: number, canonicalName: string, alias: string | null = null, withStatic = true) =>
  ({
    id: `${solarSystemId}`,
    name: canonicalName,
    temporary_name: alias,
    ...(withStatic ? { system_static_info: { solar_system_id: solarSystemId, solar_system_name: canonicalName } } : {}),
  }) as unknown as SolarSystemRawType;

const makeCharacter = (eveId: string, name: string, solarSystemId: number | null, online = true) =>
  ({
    eve_id: eveId,
    name,
    online,
    location: solarSystemId == null ? null : { solar_system_id: solarSystemId, station_id: null, structure_id: null },
  }) as unknown as CharacterTypeRaw;

const systems = [makeSystem(31_000_001, 'J100001', 'Home'), makeSystem(31_000_002, 'J100002')];

const base = {
  characters: [makeCharacter('main', 'Main Pilot', 31_000_001)],
  followingCharacterEveId: null,
  mainCharacterEveId: 'main',
  selectedMapSystemId: '31000002',
  systems,
  userCharacters: ['main'],
};

describe('signature paste guard', () => {
  it('warns when the selected system is not where the main character is', () => {
    expect(getSignaturePasteLocationWarning(base)).toEqual({
      activeCharacterName: 'Main Pilot',
      currentMapSystemId: '31000001',
      currentSystemName: 'Home (J100001)',
      currentSolarSystemId: 31_000_001,
      selectedMapSystemId: '31000002',
      selectedSystemName: 'J100002',
    });
  });

  it('does not warn in the right system', () => {
    expect(getSignaturePasteLocationWarning({ ...base, selectedMapSystemId: '31000001' })).toBeNull();
  });

  it('prefers the followed character over the main character', () => {
    const warning = getSignaturePasteLocationWarning({
      ...base,
      characters: [makeCharacter('main', 'Main Pilot', 31_000_001), makeCharacter('scout', 'Scout', 31_000_002)],
      followingCharacterEveId: 'scout',
      userCharacters: ['main', 'scout'],
    });
    expect(warning).toBeNull();
  });

  it('falls back to your only online located character', () => {
    const warning = getSignaturePasteLocationWarning({
      ...base,
      characters: [makeCharacter('only', 'Only Pilot', 31_000_001)],
      mainCharacterEveId: null,
      userCharacters: ['only'],
    });
    expect(warning?.activeCharacterName).toBe('Only Pilot');
  });

  it('does not guess between several online characters in different places', () => {
    const warning = getSignaturePasteLocationWarning({
      ...base,
      characters: [makeCharacter('one', 'One', 31_000_001), makeCharacter('two', 'Two', 31_000_003)],
      mainCharacterEveId: null,
      userCharacters: ['one', 'two'],
    });
    expect(warning).toBeNull();
  });

  it('ignores unlocated and other people’s characters', () => {
    expect(getSignaturePasteLocationWarning({ ...base, characters: [makeCharacter('main', 'Main', null)] })).toBeNull();
    expect(getSignaturePasteLocationWarning({ ...base, userCharacters: [] })).toBeNull();
    expect(getSignaturePasteLocationWarning({ ...base, selectedMapSystemId: undefined })).toBeNull();
  });

  it('still uses a character shown offline when none is online', () => {
    const warning = getSignaturePasteLocationWarning({
      ...base,
      characters: [makeCharacter('scout', 'Siig', 31_000_001, false), makeCharacter('main', 'Alt', null, false)],
      userCharacters: ['scout', 'main'],
    });
    expect(warning?.activeCharacterName).toBe('Siig');
  });

  it('prefers an online character over an offline main', () => {
    const warning = getSignaturePasteLocationWarning({
      ...base,
      characters: [makeCharacter('main', 'Main', 31_000_002, false), makeCharacter('scout', 'Scout', 31_000_001)],
      userCharacters: ['main', 'scout'],
    });
    expect(warning?.activeCharacterName).toBe('Scout');
  });

  it('still works when systems have no static info', () => {
    const bare = [makeSystem(31_000_001, 'J100001', 'Home', false), makeSystem(31_000_002, 'J100002', null, false)];
    expect(getSignaturePasteLocationWarning({ ...base, systems: bare })).toMatchObject({
      currentMapSystemId: '31000001',
      currentSystemName: 'Home (J100001)',
      selectedSystemName: 'J100002',
    });
  });

  it('names a system that is not on the map by its id', () => {
    const warning = getSignaturePasteLocationWarning({
      ...base,
      characters: [makeCharacter('main', 'Main Pilot', 30_000_142)],
    });
    expect(warning).toMatchObject({ currentMapSystemId: null, currentSystemName: 'solar system 30000142' });
  });
});
