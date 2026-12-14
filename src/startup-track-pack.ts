import type { PackStatus, PackProgress } from './track-pack-store.ts';

export type StartupTrackPhase = 'checking' | 'downloading' | 'updating' | 'verifying';
export type StartupTrackReport = (phase: StartupTrackPhase, percent: number) => void;

export async function ensureStartupTrackPack(pack: {
  status(): Promise<PackStatus>;
  updateRequired(): Promise<boolean>;
  install(report: (progress: Pick<PackProgress, 'done' | 'total'>) => void): Promise<unknown>;
}, report: StartupTrackReport = () => {}): Promise<'ready' | 'unavailable'> {
  report('checking', 0);
  const status = await pack.status();
  if (status === 'unavailable') return status;
  const update = status === 'update' || await pack.updateRequired();
  if (status === 'ready' && !update) return status;
  const phase = update ? 'updating' : 'downloading';
  report(phase, 0);
  let completed = 0, total = 0, fraction = 0;
  let anchorDone = 0, anchorFraction = 0;
  await pack.install(({ done, total: nextTotal }) => {
    if (nextTotal !== total) {
      anchorDone = completed;
      anchorFraction = fraction;
      total = nextTotal;
    }
    completed = Math.max(completed, done);
    const remaining = (completed - anchorDone) / Math.max(1, total - anchorDone);
    fraction = anchorFraction + (1 - anchorFraction) * Math.min(.99, remaining);
    report(phase, Math.min(99, Math.round(100 * fraction)));
  });
  report('verifying', 100);
  if (await pack.status() !== 'ready' || await pack.updateRequired()) throw Error('Startup track pack incomplete');
  return 'ready';
}
