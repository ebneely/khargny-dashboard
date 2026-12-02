import { describe, expect, it } from 'vitest';
import { foldKuma, stateOf, summarize } from './uptime-status';

describe('uptime status', () => {
  it('maps heartbeats to states', () => {
    expect(stateOf(1, 100)).toBe('up');
    expect(stateOf(1, 2500)).toBe('slow');
    expect(stateOf(2, null)).toBe('slow');
    expect(stateOf(0, null)).toBe('down');
    expect(stateOf(3, null)).toBe('up');
  });
  it('folds the two Kuma payloads', () => {
    const rows = foldKuma(
      { publicGroupList: [{ monitorList: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }] }] },
      { heartbeatList: { 1: [{ status: 1, ping: 10.4 }], 2: [{ status: 1, ping: 5 }, { status: 0, ping: null }] }, uptimeList: { '1_24': 0.9964, '2_24': 1 } },
    );
    expect(rows.map((r) => r.state)).toEqual(['up', 'down', 'slow']);
    expect(rows[0]).toMatchObject({ uptime: 99.6, ping: 10 });
    expect(rows[2].uptime).toBeNull();
    expect(summarize(rows)).toEqual({ down: 1, slow: 1 });
  });
});
