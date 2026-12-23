import type { CloudServices } from './cloud-ui.ts';

// `#cloud-services` for the desktop build: progress stays on this device and no Firebase is bundled.
// Google refuses sign-in inside an app window; adding it means a system-browser flow here.
const unavailable = () => Promise.reject(new Error('Cloud save is not part of the desktop build'));
export const watchCloudUser: CloudServices['watchCloudUser'] = onUser => onUser(null);
export const prepareCloudSignIn: CloudServices['prepareCloudSignIn'] = async () => {};
export const signInToCloud: CloudServices['signInToCloud'] = unavailable;
export const signOutOfCloud: CloudServices['signOutOfCloud'] = unavailable;
export const syncCloudProgress: CloudServices['syncCloudProgress'] = unavailable;
export const deleteCloudProgress: CloudServices['deleteCloudProgress'] = unavailable;
export const syncGoogleAccountDetails: CloudServices['syncGoogleAccountDetails'] = unavailable;
