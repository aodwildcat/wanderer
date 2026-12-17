// hpwhs fork: a hole that leads to a system already on the map gets no chain number.
//
// Upstream numbers every hole you link, so the hole back to the system you came from (or
// to any other system already mapped) takes the next number, e.g. "1". Only a hole into a
// new system should be numbered. A system counts as new when the only connection it has is
// the one just made from this system (by the jump, or none yet).

type Connection = { source: string; target: string };

/** True when targetId was already on the map, linked to something other than sourceId → targetId. */
export const leadsToExistingSystem = (
  connections: Connection[] | null | undefined,
  sourceId: string | number | null | undefined,
  targetId: string | number | null | undefined,
): boolean => {
  if (sourceId == null || targetId == null) return false;
  const source = `${sourceId}`;
  const target = `${targetId}`;
  if (source === target) return false;

  return (connections ?? []).some(
    c => (c.source === target || c.target === target) && !(c.source === source && c.target === target),
  );
};
