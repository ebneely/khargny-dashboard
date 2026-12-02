/** The lucide icons an admin can give an include; the first eleven are the seeded ones. */
export const TRIP_INCLUDE_ICONS: { value: string; label: string }[] = [
  { value: 'bus', label: 'Transport' },
  { value: 'hotel', label: 'Hotel' },
  { value: 'coffee', label: 'Breakfast' },
  { value: 'utensils', label: 'Lunch' },
  { value: 'soup', label: 'Dinner' },
  { value: 'user-round', label: 'Tour guide' },
  { value: 'ticket', label: 'Entry tickets' },
  { value: 'ship', label: 'Boat trip' },
  { value: 'camera', label: 'Photography' },
  { value: 'shield-check', label: 'Insurance' },
  { value: 'cup-soda', label: 'Water and snacks' },
  { value: 'plane', label: 'Flight' },
  { value: 'train-front', label: 'Train' },
  { value: 'car', label: 'Private car' },
  { value: 'tent', label: 'Camping' },
  { value: 'waves', label: 'Swimming' },
  { value: 'mountain', label: 'Hiking' },
  { value: 'flame', label: 'Bonfire' },
  { value: 'music', label: 'Music' },
  { value: 'wifi', label: 'Wi-Fi' },
  { value: 'luggage', label: 'Luggage' },
  { value: 'gift', label: 'Gift' },
  { value: 'circle-check', label: 'Other' },
];

/** The ids after moving one row onto another's position; the same list when either is missing. */
export function moveInclude(ids: string[], source: string, target: string) {
  const from = ids.indexOf(source);
  const to = ids.indexOf(target);
  if (from < 0 || to < 0 || from === to) return ids;
  const next = [...ids];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}
