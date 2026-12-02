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
  await pack.install(({ done, total }) => {
    const percent = Math.min(100, Math.round(100 * done / Math.max(1, total)));
    report(percent === 100 ? 'verifying' : phase, percent);
  });
  report('verifying', 100);
  if (await pack.status() !== 'ready' || await pack.updateRequired()) throw Error('Startup track pack incomplete');
  return 'ready';
}
