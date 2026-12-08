import { runWorkerTick, type WorkerTickDeps } from './workerTick';

/** Finite invocation: reuse the existing worker, never poll a station twice per run. */
export async function runServerlessMonitor(deps: WorkerTickDeps, clock: () => number, deadline: number) {
  const totals = { probed: 0, events: 0, errors: 0 };
  const attempted = new Set<string>();
  while (clock() < deadline && attempted.size < deps.settings.maxMonitoredStations) {
    const batch = await runWorkerTick({
      ...deps,
      settings: { ...deps.settings, maxMonitoredStations: deps.settings.maxMonitoredStations - attempted.size },
      stations: deps.stations.filter(station => !attempted.has(station.id)),
      probe: station => {
        attempted.add(station.id);
        return deps.probe(station);
      },
      heartbeat: async () => undefined,
    });
    totals.probed += batch.probed;
    totals.events += batch.events;
    totals.errors += batch.errors;
    if (!batch.probed) break;
  }
  await deps.heartbeat({ seenAt: deps.now.toISOString(), probesLastMinute: totals.probed,
    error: totals.errors ? String(totals.errors) + ' probe errors' : null });
  return totals;
}
