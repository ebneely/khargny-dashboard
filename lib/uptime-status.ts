/** Uptime Kuma 2.x public status page JSON, folded into the rows the Today card draws. */

export type ServiceState = 'up' | 'down' | 'slow';

export interface ServiceRow {
  id: number;
  name: string;
  state: ServiceState;
  /** 24 hour uptime in percent (0-100), null when Kuma has none yet. */
  uptime: number | null;
  /** Latest response time in ms, null when the monitor has no ping (TCP checks report one, push ones do not). */
  ping: number | null;
}

export interface SystemStatusBody {
  services: ServiceRow[];
  fetchedAt: string;
}

interface StatusPage { publicGroupList?: { monitorList?: { id: number; name: string }[] }[] }
interface Heartbeats {
  heartbeatList?: Record<string, { status: number; ping: number | null }[]>;
  uptimeList?: Record<string, number>;
}

/** A reply slower than this is "Slow" even though the check passed. */
export const SLOW_MS = 2000;

/** Kuma heartbeat status: 0 down, 1 up, 2 pending (a retry is running), 3 maintenance. */
export function stateOf(status: number | undefined, ping: number | null): ServiceState {
  if (status === 0) return 'down';
  if (status === 2) return 'slow';
  return ping !== null && ping > SLOW_MS ? 'slow' : 'up';
}

export function foldKuma(page: StatusPage, beats: Heartbeats): ServiceRow[] {
  return (page.publicGroupList ?? []).flatMap((group) => group.monitorList ?? []).map((monitor) => {
    const last = beats.heartbeatList?.[String(monitor.id)]?.at(-1);
    const ping = typeof last?.ping === 'number' ? Math.round(last.ping) : null;
    const uptime = beats.uptimeList?.[`${monitor.id}_24`];
    return {
      id: monitor.id,
      name: monitor.name,
      // No heartbeat yet is not "Up": a brand new monitor shows Slow (waiting) rather than a false green.
      state: last ? stateOf(last.status, ping) : 'slow',
      uptime: typeof uptime === 'number' ? Math.round(uptime * 1000) / 10 : null,
      ping,
    };
  });
}

export function summarize(rows: ServiceRow[]): { down: number; slow: number } {
  return { down: rows.filter((r) => r.state === 'down').length, slow: rows.filter((r) => r.state === 'slow').length };
}

