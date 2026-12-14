export function syncTrackTeaser(node: Pick<HTMLImageElement, 'getAttribute' | 'setAttribute' | 'removeAttribute'>, source?: string | null): void {
  const next = source || null;
  if (node.getAttribute('src') === next) return;
  if (next) node.setAttribute('src', next);
  else node.removeAttribute('src');
}
