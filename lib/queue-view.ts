// The one view switch every review queue shares (b43 W21): All, Waiting or Done.
// Pure on purpose — no React — so the address rule is testable on its own.

export type QueueView = 'all' | 'waiting' | 'done';

/**
 * The queue's view, read from the address beside `kind=`: `?view=all|waiting|done`, none = All.
 * `?run=1` (the walk through the waiting queues) always uses the waiting rows, whatever the
 * address says; an unknown or missing value is the same as All.
 */
export function queueView(searchParams: { get(name: string): string | null }, runMode: boolean): QueueView {
  if (runMode) return 'waiting';
  const asked = searchParams.get('view');
  return asked === 'waiting' || asked === 'done' ? asked : 'all';
}

/**
 * True unless the row's state is one this queue has decided. A waiting row keeps its action
 * buttons; a decided row shows its outcome. Unknown state values stay waiting (never crash).
 */
export function rowWaiting(state: string | null | undefined, decided: readonly string[]): boolean {
  return !decided.includes(String(state ?? '').toLowerCase());
}

/** The decided time a row carries, whichever column the table keeps it in. */
export function decidedTime(...times: (string | null | undefined)[]): string | null {
  return times.find((value) => Boolean(value)) ?? null;
}
