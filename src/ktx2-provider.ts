interface Ktx2Like { dispose?(): void; setTranscoderPath(path: string): Ktx2Like; detectSupport(renderer: never): Ktx2Like }
type Ktx2Class = new () => Ktx2Like;
const importKtx2 = async (): Promise<Ktx2Class> => (await import('three/examples/jsm/loaders/KTX2Loader.js')).KTX2Loader as unknown as Ktx2Class;

const ktx2Providers = new WeakMap<object, () => Promise<Ktx2Like>>();

/** Share the worker pool across the car, scenery and pickups on the same renderer. */
export function createKtx2Provider(renderer: object, baseUrl: string, load: () => Promise<Ktx2Class> = importKtx2) {
  const existing = ktx2Providers.get(renderer);
  if (existing) return existing;
  let loader: Promise<Ktx2Like> | undefined;
  const provide = () => (loader ??= load()
    .then(Ktx2 => new Ktx2().setTranscoderPath(`${baseUrl}basis/`).detectSupport(renderer as never))
    .catch(error => { loader = undefined; throw error; }));
  ktx2Providers.set(renderer, provide);
  return provide;
}
