// Keep the legacy strip usable for older comparator builds. Deep is opt-in
// because its profiling instrumentation itself can change device measurements.
export function phonePerfLinks(metrics = 'legacy', seed) {
  if (metrics !== 'legacy' && metrics !== 'deep') throw new Error('Phone metrics must be legacy or deep.');
  if (metrics === 'legacy' && seed !== undefined) throw new Error('A phone seed requires deep metrics.');
  const value = seed === undefined ? '12345' : String(seed);
  if (!/^\d+$/.test(value) || Number(value) > 0xffffffff) throw new Error('Phone seed must be an unsigned 32-bit integer.');
  const query = metrics === 'deep' ? `?perf=deep&seed=${Number(value)}` : '?perf';
  const url = (host, port) => `http://${host}:${port}/${query}`;
  return {query, url, usbArg: port => `'${url('127.0.0.1', port)}'`};
}
