// hpwhs fork: the usual floating panels on computers, the bottom sheet on phones.
import { MapInterface } from '@/hooks/Mapper/components/mapInterface/MapInterface.tsx';
import { MobileWidgetSheet } from './MobileWidgetSheet';
import { useIsPhone } from './useIsPhone';

export const ResponsiveMapInterface = () => (useIsPhone() ? <MobileWidgetSheet /> : <MapInterface />);
