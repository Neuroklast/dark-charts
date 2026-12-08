import { describe, expect, it, vi } from 'vitest';
import { runServerlessMonitor } from './serverlessMonitor';
import { DEFAULT_RADIO_MONITOR_SETTINGS } from './constants';
import type { WorkerStation, WorkerTickDeps } from './workerTick';

const stations: WorkerStation[] = Array.from({ length: 5 }, (_, i) => ({
  id: String(i), name: 'Radio ' + i, monitorEnabled: true, legalHold: false,
  lastProbeAt: null, priority: 0, probeIntervalSeconds: 45,
  streamUrl: 'https://radio.example/live', nowPlayingUrl: null,
  metadataMode: 'auto', consecutiveFailures: 0,
}));

function dependencies(): WorkerTickDeps {
  return {
    settings: { ...DEFAULT_RADIO_MONITOR_SETTINGS, enabled: true, maxConcurrentProbes: 2 },
    featureEnabled: true, now: new Date('2026-12-01T00:00:00Z'), stations,
    catalog: { artists: [], releases: [] },
    probe: vi.fn(async () => ({ ok: false as const, health: 'no_metadata' as const, error: 'empty' })),
    insertEvent: vi.fn(async () => 'inserted' as const),
    markProbed: vi.fn(async () => undefined), heartbeat: vi.fn(async () => undefined),
  };
}
describe('bounded serverless radio monitor', () => {
  it('handles more than one batch without polling a station twice', async () => {
    const deps = dependencies();
    const result = await runServerlessMonitor(deps, () => 0, 100);
    expect(result.probed).toBe(5);
    expect(deps.probe).toHaveBeenCalledTimes(5);
    expect(deps.heartbeat).toHaveBeenCalledTimes(1);
  });
  it('does not start a batch after the deadline', async () => {
    const deps = dependencies();
    expect((await runServerlessMonitor(deps, () => 100, 100)).probed).toBe(0);
    expect(deps.probe).not.toHaveBeenCalled();
  });
  it('respects disabled monitoring and caps the total stations', async () => {
    const deps = dependencies();
    deps.settings.maxMonitoredStations = 3;
    expect((await runServerlessMonitor(deps, () => 0, 100)).probed).toBe(3);
    const disabled = { ...dependencies(), featureEnabled: false };
    expect((await runServerlessMonitor(disabled, () => 0, 100)).probed).toBe(0);
    expect(disabled.probe).not.toHaveBeenCalled();
  });
});
