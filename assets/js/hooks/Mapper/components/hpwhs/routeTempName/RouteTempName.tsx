// hpwhs fork: shows a system's temporary name (if it is on the map and has one), for the
// tooltip when hovering a system in a route.
import { useMapRootState } from '@/hooks/Mapper/mapRootProvider';

export const RouteTempName = ({ solarSystemId }: { solarSystemId: number }) => {
  const {
    data: { systems },
  } = useMapRootState();

  const tempName = systems.find(s => s.id === solarSystemId.toString())?.temporary_name?.trim();
  if (!tempName) return null;

  return <span className="mr-[4px] text-stone-300 font-bold">{tempName}</span>;
};
