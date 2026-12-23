import { startup } from './startup-screen.ts';
import { installOffer } from './pwa-install.ts';

// Capture install eligibility before the heavier game module mounts.
installOffer();

void import('./main.js').catch((error: unknown) => {
  startup.fail('module');
  console.error('Game startup failed:', error);
});
