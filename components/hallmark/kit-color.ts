// From the reference's lib/format.ts: a stable avatar colour per person (each keeps white glyphs at
// 4.5:1 or more), plus the state colours the kit's marks and dots use.
const AVATAR = ['#3E5A9A', '#A0452A', '#2F6B4F', '#6A3A7C', '#7A5210', '#2B676C', '#933E5B'];

/** Stable avatar colour per person id. */
export function avatarColor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR[h % AVATAR.length];
}

/** Priority dots (chip.tsx). */
export const PRI_DOT: Record<string, string> = { 'p-critical': 'bg-[#C8432A]', 'p-high': 'bg-[#D7811B]', 'p-medium': 'bg-tertiary', 'p-low': 'bg-tertiary/60' };
