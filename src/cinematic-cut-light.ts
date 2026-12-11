/** Presentation only: one noninteractive veil over a live render. */
export function mountCinematicCutLight(host: HTMLElement) {
  const light = document.createElement('span');
  light.className = 'cinematic-cut-light';
  light.setAttribute('aria-hidden', 'true');
  host.prepend(light);
  let previous = 0;
  return (opacity: number) => {
    const shade = Math.round(opacity * 1000);
    if (shade === previous) return;
    light.style.opacity = String(shade / 1000);
    previous = shade;
  };
}
