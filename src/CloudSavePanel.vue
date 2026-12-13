<script setup lang="ts">
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import SignInButton from './SignInButton.vue';
import { cloudView, updateCloudView } from './cloud-view-state.ts';
function hideBrokenCloudAvatar() { updateCloudView({ avatarFailed: true }); }
</script>

<template>
  <section id="cloud-save-panel" class="history-extra" aria-labelledby="cloud-title" :data-state="cloudView.statusState">
    <section class="dialog-interior-card cloud-group cloud-account-card" :hidden="cloudView.logoutHidden" aria-labelledby="cloud-account-title">
      <h4 id="cloud-account-title" data-i18n="cloud.panelAccount">Account</h4>
      <div class="cloud-account">
        <div class="cloud-player">
          <img id="cloud-avatar" class="cloud-avatar" alt="" referrerpolicy="no-referrer" :src="cloudView.avatarUrl || undefined" :hidden="!cloudView.avatarUrl || cloudView.avatarFailed" @error="hideBrokenCloudAvatar" />
          <span id="cloud-avatar-fallback" class="cloud-avatar-fallback" aria-hidden="true" :hidden="!!cloudView.avatarUrl && !cloudView.avatarFailed">G</span>
          <div class="cloud-player-details">
            <strong id="cloud-name">{{ cloudView.name }}</strong>
            <p id="cloud-identity">{{ cloudView.identity }}</p>
          </div>
        </div>
        <button type="button" class="controls-reset" id="cloud-logout" data-i18n="cloud.logout" :hidden="cloudView.logoutHidden">Sign out</button>
      </div>
      <p id="cloud-logout-note" class="cloud-logout-note" data-i18n="cloud.logoutNote" :hidden="cloudView.logoutNoteHidden">Signing out does not delete saved race results or your Google account.</p>
    </section>

    <div class="cloud-summary dialog-interior-card" :data-state="cloudView.statusState">
      <div class="cloud-summary-heading">
        <MotorsportArtIcon name="cloud" />
        <div>
          <h3 id="cloud-title" data-i18n="cloud.title">Cloud save</h3>
          <p class="cloud-badge" id="cloud-status-title">{{ cloudView.statusTitle }}</p>
        </div>
      </div>
      <div class="cloud-state-readout">
        <p id="cloud-status" role="status" :data-cloud-state="cloudView.statusState" :aria-busy="cloudView.statusBusy">{{ cloudView.statusText }}</p>
        <p id="cloud-last-sync" :hidden="!cloudView.loginHidden">{{ cloudView.lastSyncText }}</p>
      </div>
      <div class="cloud-actions">
        <SignInButton id="cloud-login" label-key="cloud.login" :hidden="cloudView.loginHidden" :disabled="cloudView.loginDisabled">Sign in with Google</SignInButton>
        <button type="button" class="controls-reset cloud-primary" id="cloud-sync-now" :hidden="!cloudView.loginHidden || !cloudView.switchHidden" :disabled="cloudView.syncDisabled"><MotorsportArtIcon name="sync" :size="18" hide-when-unavailable /><span>{{ cloudView.syncActionText }}</span></button>
        <button type="button" class="controls-reset cloud-primary" id="cloud-switch" data-i18n="cloud.switch" :hidden="cloudView.switchHidden">Use this account</button>
      </div>
      <p class="cloud-explanation" :hidden="!cloudView.logoutHidden" data-i18n="cloud.explain">Sign in to save race progress and restore it after clearing browser data. Existing progress on this device will be merged. Device settings and ghosts stay here.</p>
      <p class="cloud-explanation" :hidden="cloudView.logoutHidden" data-i18n="cloud.panelSignedInHint">Cloud backup covers race progress only. Device settings and ghosts stay on this device.</p>
    </div>

    <section class="dialog-interior-card cloud-group" aria-labelledby="cloud-backups-title">
      <h4 id="cloud-backups-title" data-i18n="cloud.panelBackupFiles">Backup files</h4>
      <p data-i18n="cloud.panelBackupHint">Keep a copy on this device. Importing a backup merges it with your current progress.</p>
      <div class="cloud-actions">
        <button type="button" class="controls-reset" id="cloud-export"><MotorsportArtIcon name="download" :size="18" fallback="↓" /><span data-i18n="cloud.export">Export race progress</span></button>
        <button type="button" class="controls-reset" id="cloud-import"><MotorsportArtIcon name="upload" :size="18" fallback="↑" /><span data-i18n="cloud.import">Import race progress</span></button>
        <input id="cloud-import-file" type="file" accept=".json,application/json" hidden />
      </div>
    </section>

    <section id="cloud-danger" class="dialog-interior-card cloud-group cloud-danger" :hidden="cloudView.deleteHidden" aria-labelledby="cloud-danger-title">
      <h4 id="cloud-danger-title" data-i18n="cloud.panelDelete">Delete data</h4>
      <p data-i18n="cloud.panelDeleteHint">This removes race progress from the cloud and this device, not your Google account.</p>
      <button type="button" class="controls-reset" id="cloud-delete" data-i18n="cloud.delete" :hidden="cloudView.deleteHidden" :disabled="cloudView.deleteDisabled">Delete race progress</button>
    </section>
  </section>
</template>

<style scoped>
#cloud-save-panel { margin: 0; padding: 4px 0; border: 0; }
.cloud-summary { --state-ink: #b8cadd; --state-fill: #27364a; }
.cloud-summary[data-state="syncing"], .cloud-summary[data-state="signing-in"] { --state-ink: #a4ecff; --state-fill: #123749; }
.cloud-summary[data-state="synced"] { --state-ink: #a5f0cc; --state-fill: #164436; }
.cloud-summary:is([data-state="offline"], [data-state="other-account"], [data-state="deleting"]) { --state-ink: #ffe1a5; --state-fill: #4e391d; }
.cloud-summary:is([data-state="error"], [data-state="local-error"]) { --state-ink: #ffc9c1; --state-fill: #543137; }
.cloud-summary-heading { display: flex; align-items: center; gap: 11px; min-width: 0; }
.cloud-summary-heading h3 { margin: 0; font: 750 clamp(21px, 4vw, 27px)/1.15 system-ui, sans-serif; color: #f4faff; }
.cloud-summary .cloud-badge { display: inline-flex; align-items: center; gap: 6px; margin: 5px 0 0; padding: 3px 9px; border-radius: 20px; background: var(--state-fill); color: var(--state-ink); font-weight: 760; font-size: 12px; }
.cloud-badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
#cloud-status { margin: 0; color: #f3f9ff; font-weight: 590; }
#cloud-last-sync { margin: 5px 0 0; color: #b5cede; }
.cloud-summary .cloud-explanation { margin: 12px 0 0; padding-top: 11px; border-top: 1px solid #52718b80; }
.cloud-group { margin-top: 10px; }
.cloud-account-card { margin: 0 0 10px; }
.cloud-state-readout { margin-top: 10px; padding: 8px 10px; border-inline-start: 2px solid var(--state-ink); }
.cloud-actions > :is(#cloud-sync-now, #cloud-export, #cloud-import) { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.cloud-group h4 { margin: 0; color: #f3f9ff; font: 700 16px/1.3 system-ui, sans-serif; }
.cloud-group p, .cloud-explanation, #cloud-last-sync { margin-bottom: 0; color: #c6dae8; font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
.cloud-account { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
.cloud-account .cloud-player { margin: 7px 0 0; }
.cloud-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 11px; }
.cloud-group .controls-reset, .cloud-summary .controls-reset {
  width: auto; max-width: 100%; min-height: 44px; height: auto; padding: 8px 13px; margin: 0;
  white-space: normal; overflow-wrap: anywhere; text-align: center;
}
@media (forced-colors: none) {
  .cloud-state-readout {
    border-radius: 3px 9px 9px 3px;
    background: linear-gradient(120deg, color-mix(in srgb, var(--state-fill) 80%, #11283f), #0c1f33);
  }
  .cloud-summary .cloud-primary:not(:disabled) {
    color: #2d1508; background: linear-gradient(160deg, #ffe0a9, #ff9750);
    border-color: #ffe3ba; font-weight: 800;
    box-shadow: inset 0 1px #fff5d5, 0 2px 7px #070e15a6;
  }
  .cloud-summary .cloud-primary:not(:disabled):hover { background: linear-gradient(155deg, #fff0c2, #ffb56f); }
}
.cloud-danger { border-color: #734e58; }
.cloud-danger .controls-reset { margin-top: 10px; border-color: #aa7279; color: #ffc8c4; background: #3b242c; }
#cloud-save-panel :is(button, summary):focus-visible { outline: 2px solid #cbf6ff; outline-offset: 2px; }
#cloud-save-panel [hidden] { display: none; }

@media (max-width: 440px) {
  .cloud-group .cloud-actions, .cloud-summary .cloud-actions { display: grid; grid-template-columns: minmax(0, 1fr); }
  .cloud-group .cloud-actions > button, .cloud-summary .cloud-actions > button { width: 100%; justify-content: center; }
}
@media (forced-colors: active) {
  .cloud-badge { border: 1px solid currentColor; }
  #cloud-save-panel :is(button, summary):focus-visible { outline-color: Highlight; }
}
</style>
