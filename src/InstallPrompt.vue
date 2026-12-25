<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { installOffer, type InstallMode, type InstallGuide } from './pwa-install.ts';
import { INSTALL_COPY } from './pwa-install-copy.ts';
import type { Locale } from './locale-preference.ts';

const props = defineProps<{ locale: Locale }>();
const copy = computed(() => INSTALL_COPY[props.locale]);
const dialog = ref<HTMLDialogElement>();
const cancelButton = ref<HTMLButtonElement>();
const primaryButton = ref<HTMLButtonElement>();
const mode = ref<InstallMode | null>(null);
const guide = ref<InstallGuide | null>(null);
const busy = ref(false);
const icon = import.meta.env.BASE_URL + 'icons/icon-512.png';
let unsubscribe: (() => void) | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let phaseObserver: MutationObserver | undefined;
let autoUntil = 0;
let opener: HTMLElement | null = null;
let active = false;

const home = () => document.body.dataset.phase === 'ready'
  && !document.hidden && !document.getElementById('app')?.inert
  && document.getElementById('startup')?.hidden !== false
  && document.getElementById('intro')?.hidden !== true
  && document.getElementById('intro')?.inert !== true
  && !document.body.classList.contains('layout-editing');

function hide() {
  if (!active) return;
  active = false;
  dialog.value?.close();
  if (home()) {
    const restore = opener?.isConnected && opener.getClientRects().length ? opener : document.querySelector<HTMLElement>('#settings-panel[open] #settings-close');
    restore?.focus({ preventScroll: true });
  }
  opener = null;
}
function dismiss() {
  installOffer().dismiss();
  hide();
}
function show(from: HTMLElement | null, manualSettings = false) {
  mode.value = installOffer().mode();
  const occupied = manualSettings ? 'dialog[open]:not(#settings-panel), #lobby-mode-options:not([hidden])' : 'dialog[open], #lobby-mode-options:not([hidden])';
  if (!mode.value || !home() || document.querySelector(occupied) || !dialog.value) return false;
  opener = from;
  guide.value = null;
  active = true;
  dialog.value.showModal();
  cancelButton.value?.focus({ preventScroll: true });
  return true;
}
// Real startup settlement only, not a preload or racing state. Leave other dialogs first;
// abandon this invitation after a minute rather than interrupting later gameplay.
function attemptAutomatic() {
  clearTimeout(timer);
  if (!autoUntil || Date.now() >= autoUntil) { autoUntil = 0; return; }
  if (installOffer().canOffer() && show(document.activeElement as HTMLElement | null)) {
    autoUntil = 0;
    return;
  }
  timer = setTimeout(attemptAutomatic, 1200);
}
function onLobbyEntered() {
  autoUntil = Date.now() + 60_000;
  clearTimeout(timer);
  timer = setTimeout(attemptAutomatic, 3000);
}
function manual() {
  autoUntil = 0;
  clearTimeout(timer);
  show(document.getElementById('install-settings-button'), true);
}
async function choose() {
  if (busy.value) return;
  if (guide.value) { dismiss(); return; }
  const offer = installOffer();
  busy.value = true;
  // Directly call the browser API from the trusted click; no intervening await.
  const pending = offer.install();
  const result = await pending;
  busy.value = false;
  if (!active) return;
  if (result === 'unavailable') {
    guide.value = offer.mode() === 'native' ? null : offer.guide() ?? 'unsupported';
    return;
  }
  hide();
}
function backdrop(event: MouseEvent) {
  if (event.target !== dialog.value) return;
  const box = dialog.value.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dismiss();
}
onMounted(() => {
  const offer = installOffer();
  mode.value = offer.mode();
  unsubscribe = offer.subscribe(() => {
    mode.value = offer.mode();
    if (!mode.value) hide();
    else if (mode.value === 'native' && guide.value) {
      guide.value = null;
      if (active) primaryButton.value?.focus({ preventScroll: true });
    }
  });
  phaseObserver = new MutationObserver(() => {
    if (!home()) {
      hide();
      if (document.body.dataset.phase !== 'ready') { autoUntil = 0; clearTimeout(timer); }
    }
  });
  phaseObserver.observe(document.body, { attributes: true, attributeFilter: ['data-phase', 'class'] });
  window.addEventListener('skyline-install-lobby-entered', onLobbyEntered);
  window.addEventListener('skyline-install-request', manual);
});
onUnmounted(() => {
  unsubscribe?.();
  phaseObserver?.disconnect();
  clearTimeout(timer);
  window.removeEventListener('skyline-install-lobby-entered', onLobbyEntered);
  window.removeEventListener('skyline-install-request', manual);
});
</script>

<template>
  <dialog ref="dialog" id="pwa-install-dialog" aria-labelledby="pwa-install-title" aria-describedby="pwa-install-copy"
    @cancel.prevent="dismiss" @click="backdrop" @keydown.stop>
    <div class="install-trackline" aria-hidden="true"></div>
    <header class="install-header">
      <img :src="icon" width="72" height="72" alt="" decoding="async" class="install-icon" />
      <div class="install-brand">
        <h2 id="pwa-install-title">{{ copy.title }}</h2>
        <p id="pwa-install-copy">{{ copy.benefit }}</p>
      </div>
    </header>
    <div v-if="guide" class="install-guide" role="region" :aria-label="copy.guideTitle" tabindex="0">
      <h3>{{ copy.guideTitle }}</h3>
      <p v-for="step in copy.guides[guide]" :key="step">{{ step }}</p>
    </div>
    <footer class="install-actions">
      <button v-if="!guide" ref="cancelButton" class="install-later" type="button" :disabled="busy" @click="dismiss">{{ copy.cancel }}</button>
      <button ref="primaryButton" class="install-primary" type="button" :aria-disabled="busy" @click="choose">{{ guide ? copy.done : mode === 'native' ? copy.install : copy.help }}</button>
    </footer>
  </dialog>
</template>

<style scoped>
#pwa-install-dialog {
  --pwa-cyan: #98e4ff; --pwa-ember: #ff9b62;
  position: fixed; inset: 0; margin: auto; width: min(480px, calc(100% - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)));
  max-height: calc(100dvh - 32px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
  padding: 24px; box-sizing: border-box; overflow: hidden; overscroll-behavior: contain;
  color: #f4f0e9; border: 1px solid #65889e; border-radius: 18px 5px 18px 5px;
  background: linear-gradient(136deg, #17344a 0%, #101f31 42%, #08121f 78%);
  box-shadow: 0 28px 100px #020709d9, inset 0 1px #bfeaff3d; isolation: isolate;
  font-family: inherit; text-align: left;
}
#pwa-install-dialog[open] { display: flex; flex-direction: column; }
#pwa-install-dialog::backdrop { background: #030b18b8; }
.install-trackline { position: absolute; inset: 0 0 auto; height: 4px; background: linear-gradient(90deg, var(--pwa-cyan) 0 32%, transparent 32% 43%, var(--pwa-ember) 43% 100%); }
.install-header { flex: none; display: flex; align-items: center; gap: 16px; }
.install-icon { display: block; flex: none; width: 72px; height: 72px; border-radius: 15px; border: 1px solid #a7dbec45; box-shadow: 0 8px 22px #0006; }
.install-brand { min-width: 0; }
.install-brand h2 { margin: 0 0 7px; font-size: 1.35rem; line-height: 1.25; font-weight: 800; }
.install-brand p { margin: 0; font-size: .95rem; color: #c2d4df; line-height: 1.45; }
.install-guide { margin: 18px 0 0; min-height: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #729bad #14283a; }
.install-guide h3 { margin: 0 0 8px; color: var(--pwa-cyan); font-size: 1rem; }
.install-guide p { margin: 7px 0; color: #d8e6ee; line-height: 1.5; font-size: .92rem; }
.install-actions { flex: none; display: flex; justify-content: end; gap: 10px; margin-top: 24px; }
.install-actions button { min-height: 48px; min-width: 98px; padding: 12px 18px; border-radius: 9px 3px 9px 3px; line-height: 1.3; font-weight: 750; overflow-wrap: anywhere; }
.install-later { background: #101f2d; border: 1px solid #668498; color: #d8e6ee; }
.install-primary { background: linear-gradient(150deg, #ffc38a, #ff865b); color: #201610; border: 1px solid #ffe0b5; box-shadow: inset 0 1px #fff7; }
#pwa-install-dialog :focus-visible { outline: 2px solid var(--pwa-cyan); outline-offset: -4px; }
.install-primary:focus-visible { outline-color: #142231 !important; }
@media (hover: hover) { .install-actions button:hover { filter: brightness(1.13); } }
@media (max-width: 450px) {
  #pwa-install-dialog { padding: 20px 18px; }
  .install-icon { width: 60px; height: 60px; border-radius: 13px; }
  .install-header { gap: 12px; }
  .install-actions > button { flex: 1 1 0; min-width: 0; }
}
@media (max-width: 360px) {
  .install-header { flex-direction: column; align-items: flex-start; }
  .install-actions { flex-direction: column; }
  .install-actions > button { flex: none; width: 100%; }
}
@media (max-height: 380px) and (orientation: landscape) {
  #pwa-install-dialog { padding: 16px 20px; width: min(520px, calc(100% - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))); }
  .install-icon { width: 54px; height: 54px; }
  .install-actions { margin-top: 12px; }
  .install-guide { margin-top: 9px; }
}
@media (forced-colors: active) {
  #pwa-install-dialog, .install-actions button { background: Canvas; color: CanvasText; border-color: ButtonText; }
  .install-brand p, .install-guide h3, .install-guide p { color: CanvasText; }
  #pwa-install-dialog :focus-visible { outline-color: Highlight !important; }
}
</style>
