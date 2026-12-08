// The browser's real 2.5s no-reading fallback must not race the Playwright transport.
// Record the actual waiting state and feed a simulated reading from the page itself.
export const armTiltReading = (page, gamma) => page.evaluate(gamma => {
  const status = document.querySelector('#tilt-status');
  window.tiltWaitingObserved = false;
  const observer = new MutationObserver(() => {
    if (!status.textContent.includes('Waiting for tilt readings')) return;
    observer.disconnect();
    window.tiltWaitingObserved = true;
    if (gamma !== null) window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { gamma, beta: 20 }));
  });
  observer.observe(status, { childList: true, characterData: true, subtree: true });
}, gamma);
