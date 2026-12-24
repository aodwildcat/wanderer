import { WindowProps } from '@/hooks/Mapper/components/ui-kit/WindowManager/types.ts';
import {
  CommentsWidget,
  LocalCharacters,
  SystemInfo,
  SystemSignatures,
  SystemStructures,
  WRoutesPublic,
  WRoutesUser,
  WRoutesBy,
  WSystemKills,
} from '@/hooks/Mapper/components/mapInterface/widgets';
import { TrackedCharactersWidget } from '@/hooks/Mapper/components/hpwhs/trackedCharacters/TrackedCharactersWidget';
import { EveScoutWidget } from '@/hooks/Mapper/components/hpwhs/eveScout/EveScoutWidget';
import { MapSignaturesWidget } from '@/hooks/Mapper/components/hpwhs/mapSignatures/MapSignaturesWidget';
import { SkyhooksWidget } from '@/hooks/Mapper/components/hpwhs/skyhooks/SkyhooksWidget';

export const CURRENT_WINDOWS_VERSION = 9;
export const WINDOWS_LOCAL_STORE_KEY = 'windows:settings:v2';

export enum WidgetsIds {
  info = 'info',
  signatures = 'signatures',
  local = 'local',
  routes = 'routes',
  routesBy = 'routesBy',
  structures = 'structures',
  kills = 'kills',
  comments = 'comments',
  userRoutes = 'userRoutes',
  trackedCharacters = 'hpwhsTrackedCharacters', // hpwhs fork (managers and admins)
  thera = 'hpwhsThera', // hpwhs fork
  turnur = 'hpwhsTurnur', // hpwhs fork
  mapSignatures = 'hpwhsMapSignatures', // hpwhs fork
  skyhooks = 'hpwhsSkyhooks', // hpwhs fork
}

export const STORED_VISIBLE_WIDGETS_DEFAULT = [
  WidgetsIds.info,
  WidgetsIds.local,
  WidgetsIds.routes,
  WidgetsIds.signatures,
];

export const DEFAULT_WIDGETS: WindowProps[] = [
  {
    id: WidgetsIds.info,
    position: { x: 10, y: 10 },
    size: { width: 250, height: 200 },
    zIndex: 0,
    content: () => <SystemInfo />,
  },
  {
    id: WidgetsIds.signatures,
    position: { x: 10, y: 220 },
    size: { width: 250, height: 300 },
    zIndex: 0,
    content: () => <SystemSignatures />,
  },
  {
    id: WidgetsIds.local,
    position: { x: 270, y: 10 },
    size: { width: 250, height: 510 },
    zIndex: 0,
    content: () => <LocalCharacters />,
  },
  {
    id: WidgetsIds.routes,
    position: { x: 10, y: 530 },
    size: { width: 510, height: 200 },
    zIndex: 0,
    content: () => <WRoutesPublic />,
  },
  {
    id: WidgetsIds.routesBy,
    position: { x: 10, y: 740 },
    size: { width: 510, height: 200 },
    zIndex: 0,
    content: () => <WRoutesBy />,
  },
  {
    id: WidgetsIds.userRoutes,
    position: { x: 10, y: 10 },
    size: { width: 510, height: 200 },
    zIndex: 0,
    content: () => <WRoutesUser />,
  },
  {
    id: WidgetsIds.structures,
    position: { x: 10, y: 730 },
    size: { width: 510, height: 200 },
    zIndex: 0,
    content: () => <SystemStructures />,
  },
  {
    id: WidgetsIds.kills,
    position: { x: 270, y: 730 },
    size: { width: 510, height: 200 },
    zIndex: 0,
    content: () => <WSystemKills />,
  },
  {
    id: WidgetsIds.comments,
    position: { x: 10, y: 10 },
    size: { width: 250, height: 300 },
    zIndex: 0,
    content: () => <CommentsWidget />,
  },
  // hpwhs fork: tracked characters with untrack, for managers and admins
  {
    id: WidgetsIds.trackedCharacters,
    position: { x: 530, y: 10 },
    size: { width: 300, height: 300 },
    zIndex: 0,
    content: () => <TrackedCharactersWidget />,
  },
  // hpwhs fork: Thera and Turnur connections from EVE-Scout
  {
    id: WidgetsIds.thera,
    position: { x: 10, y: 320 },
    size: { width: 560, height: 360 },
    zIndex: 0,
    content: () => <EveScoutWidget hub="thera" />,
  },
  {
    id: WidgetsIds.turnur,
    position: { x: 580, y: 320 },
    size: { width: 560, height: 300 },
    zIndex: 0,
    content: () => <EveScoutWidget hub="turnur" />,
  },
  // hpwhs fork: every signature on the map, filterable
  {
    id: WidgetsIds.mapSignatures,
    position: { x: 10, y: 10 },
    size: { width: 560, height: 360 },
    zIndex: 0,
    content: () => <MapSignaturesWidget />,
  },
  // hpwhs fork: raidable skyhooks near the selected nullsec system (from the bridge)
  {
    id: WidgetsIds.skyhooks,
    position: { x: 580, y: 10 },
    size: { width: 620, height: 320 },
    zIndex: 0,
    content: () => <SkyhooksWidget />,
  },
];

type WidgetsCheckboxesType = {
  id: WidgetsIds;
  label: string;
}[];

export const WIDGETS_CHECKBOXES_PROPS: WidgetsCheckboxesType = [
  {
    id: WidgetsIds.info,
    label: 'System Info',
  },
  {
    id: WidgetsIds.signatures,
    label: 'Signatures',
  },
  {
    id: WidgetsIds.local,
    label: 'Local',
  },
  {
    id: WidgetsIds.routes,
    label: 'Routes',
  },
  {
    id: WidgetsIds.routesBy,
    label: 'Routes By',
  },
  {
    id: WidgetsIds.userRoutes,
    label: 'User Routes',
  },
  {
    id: WidgetsIds.structures,
    label: 'Structures',
  },
  {
    id: WidgetsIds.kills,
    label: 'Kills',
  },
  {
    id: WidgetsIds.comments,
    label: 'Comments',
  },
  { id: WidgetsIds.trackedCharacters, label: 'Tracked Characters' }, // hpwhs fork (managers and admins)
  { id: WidgetsIds.thera, label: 'Thera Connections' }, // hpwhs fork
  { id: WidgetsIds.turnur, label: 'Turnur Connections' }, // hpwhs fork
  { id: WidgetsIds.mapSignatures, label: 'Map Signatures' }, // hpwhs fork
  { id: WidgetsIds.skyhooks, label: 'Skyhooks' }, // hpwhs fork
];

// hpwhs fork: widgets only map managers and admins can switch on
export const MANAGER_ONLY_WIDGETS: WidgetsIds[] = [WidgetsIds.trackedCharacters];
