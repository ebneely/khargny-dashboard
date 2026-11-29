import { AR_LOCALE } from './locale';

const ZONE = 'Africa/Cairo';
const offsetFormat = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, timeZoneName: 'longOffset' });

/** Cairo's offset from UTC at an instant, as minutes (120 in winter, 180 in summer time). */
function cairoOffsetMinutes(at: number): number {
  const label = offsetFormat.formatToParts(new Date(at)).find((part) => part.type === 'timeZoneName')?.value ?? 'GMT+02:00';
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(label);
  return match ? (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 120;
}

/** "2026-12-05T20:00" (Cairo wall time, as a datetime-local input gives it) -> "2026-12-05T20:00:00+02:00". */
export function cairoIso(local: string): string {
  const wall = Date.parse(`${local}:00Z`);
  // The offset is read at the first guess, then again at the corrected instant, so a date next to the clock change still lands right.
  const first = wall - cairoOffsetMinutes(wall - 120 * 60_000) * 60_000;
  const minutes = cairoOffsetMinutes(first);
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  return `${local}:00${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

/** An ISO instant -> "2026-12-05T20:00", the Cairo wall time a datetime-local input shows. */
export function cairoLocal(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

/** "Fri 5 Dec · 8:00 pm – 11:00 pm" in Cairo time; an event that ends on another day names that day too. */
export function eventWhen(startsAt: string, endsAt: string, lang: 'ar' | 'en'): string {
  const locale = lang === 'ar' ? AR_LOCALE : 'en-GB';
  const day = new Intl.DateTimeFormat(locale, { timeZone: ZONE, weekday: 'short', day: 'numeric', month: 'short' });
  const time = new Intl.DateTimeFormat(locale, { timeZone: ZONE, hour: 'numeric', minute: '2-digit', hour12: true });
  const label = (value: string) => day.formatToParts(new Date(value)).filter((part) => part.type !== 'literal' || part.value.trim()).map((part) => part.value).join(' ').replace(/\s+/g, ' ');
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const sameDay = cairoLocal(startsAt).slice(0, 10) === cairoLocal(endsAt).slice(0, 10);
  return `${label(startsAt)} · ${time.format(start)} – ${sameDay ? '' : `${label(endsAt)} `}${time.format(end)}`;
}
