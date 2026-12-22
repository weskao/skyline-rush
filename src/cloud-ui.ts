import { t, formatDate } from './i18n.ts';
import { confirmDialog } from './confirm-dialog.ts';
import { updateCloudView, updateCloudProfile } from './cloud-view-state.ts';
import { claimCloudOwner, saveLocalProgress, clearLocalProgress, cloudFailureStatus, switchCloudAccount, readCloudSyncStatus,
  writeCloudSyncStatus, readLocalModeBests, saveLocalModeBests, mergeProgress, mergeModeBests, parseProgressExport } from './cloud-progress.ts';
import { loadChallengeMedals, mergeChallengeMedals, type ChallengeMedalState } from './history-challenge-medals.ts';
import { NO_TRIALS } from './car-catalog.ts';
import type { MergedProgress } from './cloud-progress-merge.ts';
import { resultCloudStatus, signInOutcome, type SignInOutcome } from './result-cloud-status.ts';

export interface CloudUser {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
}
/** Firebase Auth/Firestore calls, injected so this controller never initializes Firebase itself. */
export interface CloudServices {
  watchCloudUser(onUser: (user: CloudUser | null) => void, onError?: (error: Error) => void): unknown;
  /** Loads what the sign-in popup needs, so a later click can open it at once. */
  prepareCloudSignIn(): Promise<unknown>;
  signInToCloud(): Promise<unknown>;
  signOutOfCloud(): Promise<unknown>;
  syncCloudProgress(localProgress: () => object): Promise<MergedProgress | null>;
  deleteCloudProgress(uid: string): Promise<unknown>;
  syncGoogleAccountDetails(uid: string): Promise<unknown>;
}
type Progress = Parameters<typeof saveLocalProgress>[0];
interface CloudOptions {
  services: CloudServices;
  /** The session's current progress, which may be newer than storage when storage is blocked. */
  getProgress(): Progress;
  getLocalChallengeMedals?(): ChallengeMedalState;
  /** Adopt merged progress into the session and refresh the screens that show it. */
  applyProgress(merged: MergedProgress, localChallengeMedals?: ChallengeMedalState): void;
}

const CLOUD_STATE: Readonly<Record<string, string>> = Object.freeze({
  'cloud.local': 'signed-out',
  'cloud.panelSigningInMessage': 'signing-in',
  'cloud.signedOut': 'signed-out',
  'cloud.syncing': 'syncing',
  'cloud.saved': 'synced',
  'cloud.savedAt': 'synced',
  'cloud.pending': 'offline',
  'cloud.pendingAt': 'offline',
  'cloud.quota': 'error',
  'cloud.failed': 'error',
  'cloud.popupBlocked': 'error',
  'cloud.localFailed': 'local-error',
  'cloud.otherAccount': 'other-account',
  'cloud.deletePending': 'deleting',
  'cloud.imported': 'imported',
  'cloud.importFailed': 'error',
});
export const cloudStatusState = (key: string): string => CLOUD_STATE[key] ?? 'error';
const CLOUD_STATUS_TITLES: Readonly<Record<string, string>> = Object.freeze({
  'signed-out': 'cloud.panelNotBackedUp', 'signing-in': 'cloud.panelSigningIn', syncing: 'cloud.panelSyncing',
  synced: 'cloud.panelBackedUp', offline: 'cloud.panelPending', error: 'cloud.panelFailed',
  'local-error': 'cloud.panelStorageFailed', 'other-account': 'cloud.panelOtherAccount',
  deleting: 'cloud.panelDeletionPending', imported: 'cloud.panelImported',
});
export const safeAvatarUrl = (url: unknown): string => typeof url === 'string' && /^https:\/\//.test(url) ? url : '';

const CLOUD_OWNER_KEY = 'skyline-rush-cloud-owner';
const cloudSyncKey = (uid: string): string => `skyline-rush-cloud-synced-${uid}`;
const cloudDeletingKey = (uid: string): string => `skyline-rush-cloud-deleting:${uid}`;
const isCloudDeleting = (uid: string): boolean => {
  try { return localStorage.getItem(cloudDeletingKey(uid)) === '1'; } catch { return false; }
};

export function setupCloudUI({ services, getProgress, applyProgress, getLocalChallengeMedals = loadChallengeMedals }: CloudOptions) {
  const $ = <T extends Element = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
  let cloudUser: CloudUser | null = null;
  const accountListeners = new Set<(uid: string | null) => void>();
  let cloudStatusKey = 'cloud.local';
  let cloudOwner: string | null = null;
  try { cloudOwner = localStorage.getItem(CLOUD_OWNER_KEY); } catch { /* Gracefully degrade in blocked storage. */ }
  let cloudPending = false;
  let cloudDeleting = false;
  let cloudSync: Promise<unknown> = Promise.resolve();
  let profileSync: Promise<unknown> = Promise.resolve();
  let lastCloudSync: Date | null = null;
  let resultSignIn: SignInOutcome = 'idle';
  let resultRevision = 0;
  let syncRevision = 0;

  function announceCloud(key: string): void {
    cloudStatusKey = key;
    const state = cloudStatusState(key);
    const waiting = state === 'syncing';
    const retry = cloudPending && (state === 'offline' || state === 'error' || state === 'local-error');
    const title = key === 'cloud.importFailed' ? 'cloud.panelImportFailed' : CLOUD_STATUS_TITLES[state] ?? 'cloud.panelFailed';
    const message = cloudUser && retry && key === 'cloud.failed' ? 'cloud.panelSyncFailedMessage' : key;
    updateCloudView({ statusText: t(message), statusTitle: t(title), statusState: state,
      statusBusy: waiting || state === 'signing-in',
      syncActionText: t(waiting ? 'cloud.panelSyncAction' : retry ? 'cloud.panelRetry' : 'cloud.syncNow') });
    showResultCloud();
  }
  function showResultCloud(): void {
    // Connected = signed in with any provider: the auth observer's user, whichever provider produced it.
    const view = resultCloudStatus({ connected: cloudUser !== null, statusKey: cloudStatusKey, statusState: cloudStatusState(cloudStatusKey), signIn: resultSignIn });
    updateCloudView({ resultText: t(view.key), resultState: view.state, resultBusy: view.busy,
      resultSignInHidden: !view.signIn, resultSignInDisabled: resultSignIn === 'pending' });
  }
  /** Runs the provider sign-in; a signed-in user then syncs through the auth observer below. */
  async function signIn(): Promise<SignInOutcome> {
    try { await services.signInToCloud(); return 'done'; }
    catch (error) { console.error('Cloud sign-in failed:', error); return signInOutcome(error); }
  }
  function showCloudSession(): void {
    const user = cloudUser;
    updateCloudProfile({
      name: user?.displayName?.trim() || t('cloud.player'),
      identity: user ? t('cloud.signedInAs', { email: user.email || user.uid }) : t('cloud.signedOut'),
      avatarUrl: safeAvatarUrl(user?.photoURL),
    });
    updateCloudView({
      syncDisabled: !user || cloudDeleting || cloudOwner !== user.uid || isCloudDeleting(user.uid) || cloudStatusKey === 'cloud.syncing',
      lastSyncText: lastCloudSync
        ? t('cloud.lastSync', { time: formatDate(lastCloudSync, { dateStyle: 'medium', timeStyle: 'short' }) })
        : t('cloud.neverSynced'),
    });
  }
  function saveCloudProgress(): Promise<unknown> {
    if (!cloudUser || cloudDeleting) return Promise.resolve();
    const uid = cloudUser.uid;
    if (isCloudDeleting(uid)) {
      announceCloud('cloud.deletePending');
      return Promise.resolve();
    }
    if (cloudOwner !== uid) {
      announceCloud('cloud.otherAccount');
      return Promise.resolve();
    }
    const revision = ++syncRevision;
    cloudPending = true;
    writeCloudSyncStatus(uid, { pending: true });
    const deviceSaved = saveLocalProgress(getProgress());
    if (!navigator.onLine) {
      updateCloudView({ syncDisabled: false });
      announceCloud(cloudFailureStatus({ code: 'unavailable' }, deviceSaved));
      return Promise.resolve();
    }
    announceCloud('cloud.syncing');
    updateCloudView({ syncDisabled: true });
    const synced = cloudSync.catch(() => {})
      .then(() => !cloudDeleting && cloudUser?.uid === uid ? services.syncCloudProgress(getProgress) : null);
    cloudSync = synced.then(merged => {
      // The latest queued save reads current progress. An older response must never
      // overwrite a newer result or change its pending cloud status.
      if (!merged || revision !== syncRevision || cloudUser?.uid !== uid || cloudDeleting) return;
      if (!saveLocalProgress(merged)) throw new Error('Could not restore cloud progress locally');
      applyProgress(merged);
      cloudPending = false;
      lastCloudSync = new Date();
      writeCloudSyncStatus(uid, { pending: false, lastSuccess: lastCloudSync.toISOString() });
      try { localStorage.setItem(cloudSyncKey(uid), lastCloudSync.toISOString()); } catch { /* Legacy timestamp is optional. */ }
      showCloudSession();
      announceCloud('cloud.saved');
    }).catch(error => {
      if (revision === syncRevision && cloudUser?.uid === uid && !cloudDeleting)
        announceCloud(cloudFailureStatus(error, deviceSaved));
    }).finally(() => {
      if (revision === syncRevision && cloudUser?.uid === uid && cloudOwner === uid && !cloudDeleting)
        updateCloudView({ syncDisabled: false });
    });
    return cloudSync;
  }
  services.watchCloudUser(user => {
    cloudUser = user;
    for (const listener of accountListeners) listener(user?.uid ?? null);
    const status = user ? readCloudSyncStatus(user.uid) : { pending: false, lastSuccess: null };
    cloudPending = status.pending;
    lastCloudSync = status.lastSuccess ? new Date(status.lastSuccess) : null;
    if (!lastCloudSync) try {
      const legacy = user && localStorage.getItem(cloudSyncKey(user.uid));
      if (legacy && Number.isFinite(Date.parse(legacy))) lastCloudSync = new Date(legacy);
    } catch { /* No legacy sync time. */ }
    showCloudSession();
    updateCloudView({
      loginHidden: !!user, logoutHidden: !user, logoutNoteHidden: !user,
      deleteHidden: !user || (cloudOwner !== null && cloudOwner !== user.uid),
      switchHidden: true,
    });
    announceCloud(user ? 'cloud.syncing' : 'cloud.local');
    if (user) {
      const owner = claimCloudOwner(cloudOwner, user.uid);
      if (!owner) {
        updateCloudView({ switchHidden: false, deleteHidden: true });
        announceCloud('cloud.otherAccount');
        return;
      }
      cloudOwner = owner;
      try { localStorage.setItem(CLOUD_OWNER_KEY, owner); } catch { /* Owner stays in memory. */ }
      if (isCloudDeleting(user.uid)) {
        announceCloud('cloud.deletePending');
        return;
      }
      showCloudSession();
      saveCloudProgress();
      profileSync = services.syncGoogleAccountDetails(user.uid).catch(error => console.warn('Cloud account details unavailable:', error));
    }
  }, () => announceCloud('cloud.failed'));
  window.addEventListener('online', () => { if (cloudPending) saveCloudProgress(); });
  $('#cloud-sync-now').addEventListener('click', () => { if (cloudUser && cloudOwner === cloudUser.uid) saveCloudProgress(); });
  // A failed preload is silent: the click loads it again and reports the outcome.
  for (const button of ['#cloud-login', '#result-cloud-login']) for (const event of ['focus', 'pointerenter'])
    $(button).addEventListener(event, () => { services.prepareCloudSignIn().catch(() => {}); });
  $('#cloud-login').addEventListener('click', async () => {
    updateCloudView({ loginDisabled: true });
    announceCloud('cloud.panelSigningInMessage');
    const outcome = await signIn();
    if (!cloudUser && outcome !== 'done') announceCloud(outcome === 'cancelled' ? 'cloud.local' : outcome === 'blocked' ? 'cloud.popupBlocked' : 'cloud.failed');
    updateCloudView({ loginDisabled: false });
  });
  $('#result-cloud-login').addEventListener('click', async () => {
    const revision = resultRevision;
    resultSignIn = 'pending';
    showResultCloud();
    const outcome = await signIn();
    if (revision !== resultRevision) return;
    resultSignIn = outcome;
    showResultCloud();
  });
  $('#cloud-logout').addEventListener('click', () => {
    services.signOutOfCloud().catch(() => announceCloud('cloud.failed'));
  });
  $('#cloud-switch').addEventListener('click', async () => {
    if (!cloudUser || cloudOwner === cloudUser.uid) return;
    const uid = cloudUser.uid;
    if (!await confirmDialog({ title: t('cloud.switch'), body: t('cloud.switchConfirm'), confirm: t('cloud.switch'), cancel: t('confirm.cancel') })) return;
    await cloudSync.catch(() => {});
    if (cloudUser?.uid !== uid || cloudOwner === uid ||
        !saveLocalProgress({ ...getProgress(), localChallengeMedals: getLocalChallengeMedals() }) ||
        !switchCloudAccount(cloudOwner, uid)) {
      announceCloud('cloud.failed');
      return;
    }
    cloudOwner = uid;
    location.reload();
  });
  $('#cloud-export').addEventListener('click', () => {
    const contents = { ...getProgress(), permanent: readLocalModeBests(), localChallengeMedals: getLocalChallengeMedals() };
    const blob = new Blob([JSON.stringify(contents, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'skyline-rush-progress.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  });
  $('#cloud-import').addEventListener('click', () => $('#cloud-import-file').click());
  $<HTMLInputElement>('#cloud-import-file').addEventListener('change', async ({ target }) => {
    const input = target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const otherAccount = (): boolean => cloudDeleting || !!(cloudUser && cloudOwner !== cloudUser.uid);
    if (otherAccount()) {
      announceCloud('cloud.otherAccount');
      return;
    }
    if (!await confirmDialog({ title: t('cloud.import'), body: t('cloud.importConfirm'), confirm: t('cloud.import'), cancel: t('confirm.cancel') })) return;
    // The account can change while the dialog is open.
    if (otherAccount()) {
      announceCloud('cloud.otherAccount');
      return;
    }
    try {
      if (file.size > 1024 * 1024) throw new Error('Backup file is too large');
      const imported = parseProgressExport(await file.text());
      const previousProgress = getProgress();
      const previousPermanent = readLocalModeBests();
      const previousMedals = getLocalChallengeMedals();
      const localChallengeMedals = mergeChallengeMedals(previousMedals, imported.localChallengeMedals);
      const merged = mergeProgress(previousProgress, imported.progress);
      const permanent = mergeModeBests(previousPermanent, imported.permanent);
      if (!saveLocalProgress({ ...merged, localChallengeMedals })) throw new Error('Could not import into device storage');
      if (!saveLocalModeBests(permanent)) {
        saveLocalProgress({ ...NO_TRIALS, ...previousProgress, localChallengeMedals: previousMedals });
        throw new Error('Could not import permanent results');
      }
      applyProgress(merged, localChallengeMedals);
      announceCloud('cloud.imported');
      if (cloudUser) saveCloudProgress();
    } catch (error) {
      console.warn('Cloud import failed:', error);
      announceCloud('cloud.importFailed');
    }
  });
  $('#cloud-delete').addEventListener('click', async () => {
    if (!cloudUser) return;
    const uid = cloudUser.uid;
    if (!await confirmDialog({ tone: 'danger', title: t('cloud.delete'), body: t('cloud.deleteConfirm'), confirm: t('cloud.delete'), cancel: t('confirm.cancel') })) return;
    if (cloudUser?.uid !== uid || cloudDeleting) return;
    updateCloudView({ deleteDisabled: true });
    cloudDeleting = true;
    try {
      // Set the guard before deletion, so a failed local cleanup can never re-upload deleted data.
      localStorage.setItem(cloudDeletingKey(uid), '1');
      await cloudSync.catch(() => {});
      await profileSync.catch(() => {});
      if (cloudUser?.uid !== uid) return;
      await services.deleteCloudProgress(uid);
      if (!clearLocalProgress()) throw new Error('Could not clear local progress');
      localStorage.removeItem('skyline-rush-cloud-account:' + uid);
      localStorage.removeItem('skyline-rush-cloud-sync:' + uid);
      localStorage.removeItem(CLOUD_OWNER_KEY);
      localStorage.removeItem(cloudSyncKey(uid));
      localStorage.removeItem(cloudDeletingKey(uid));
      await services.signOutOfCloud();
      location.reload();
    } catch (error) {
      console.error('Cloud deletion failed:', error);
      announceCloud('cloud.deletePending');
    } finally {
      cloudDeleting = false;
      updateCloudView({ deleteDisabled: false });
    }
  });

  return {
    /** A finished race: sync it, and show the results cloud line unless the mode saves nothing (Free Drive). */
    saveRaceProgress(recorded: boolean): Promise<unknown> {
      resultRevision++;
      resultSignIn = 'idle';
      updateCloudView({ resultHidden: !recorded });
      const saving = recorded ? saveCloudProgress() : Promise.resolve();
      showResultCloud();
      return saving;
    },
    syncProgress: saveCloudProgress,
    /** Reuse the single Cloud Save auth observer for Garage account isolation. */
    subscribeAccount(listener: (uid: string | null) => void): void {
      accountListeners.add(listener);
      listener(cloudUser?.uid ?? null);
    },
    /** Re-render the Vue-owned account name, identity and status after a language switch. */
    relabel(): void { showCloudSession(); announceCloud(cloudStatusKey); },
  };
}
