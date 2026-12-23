<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { installOffer, type InstallMode } from './pwa-install.ts';
import { INSTALL_COPY } from './pwa-install-copy.ts';
import type { Locale } from './locale-preference.ts';

const props = defineProps<{ locale: Locale }>();
const copy = computed(() => INSTALL_COPY[props.locale]);
const dialog = ref<HTMLDialogElement>();
const closeButton = ref<HTMLButtonElement>();
const mode = ref<InstallMode | null>(null);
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
  active = true;
  dialog.value.showModal();
  closeButton.value?.focus({ preventScroll: true });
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
  if (mode.value !== 'native') { dismiss(); return; }
  // This call is synchronous up to the browser's prompt method, inside the trusted click.
  const install = installOffer().install();
  hide();
  await install;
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
    <button ref="closeButton" class="install-close" type="button" :aria-label="copy.close" @click="dismiss">×</button>
    <header class="install-header">
      <img :src="icon" width="88" height="88" alt="Skyline Rush" decoding="async" class="install-icon" />
      <div class="install-brand"><span>{{ copy.kicker }}</span><b>SKYLINE <em>RUSH</em></b></div>
    </header>
    <div class="install-body" role="region" aria-labelledby="pwa-install-title" tabindex="0">
      <h2 id="pwa-install-title">{{ copy.title }}</h2>
      <p id="pwa-install-copy">{{ copy.description }}</p>
      <ul v-if="mode === 'native'" class="install-benefits"><li>{{ copy.benefit }}</li><li>{{ copy.benefit2 }}</li></ul>
      <ol v-else-if="mode" class="install-guide"><li v-for="step in copy.guides[mode]" :key="step">{{ step }}</li></ol>
    </div>
    <footer class="install-actions">
      <button v-if="mode === 'native'" class="install-later" type="button" @click="dismiss">{{ copy.later }}</button>
      <button class="install-primary" type="button" @click="choose"><span>{{ mode === 'native' ? copy.native : copy.done }}</span><i aria-hidden="true">›</i></button>
    </footer>
  </dialog>
</template>

<style scoped>
#pwa-install-dialog {
  --pwa-cyan: #98e4ff; --pwa-ember: #ff9b62;
  position: fixed; inset: 0; margin: auto; width: min(520px, calc(100% - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)));
  max-height: calc(100dvh - 32px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
  padding: 26px; box-sizing: border-box; overflow: hidden; overscroll-behavior: contain;
  color: #f4f0e9; border: 1px solid #65889e; border-radius: 18px 5px 18px 5px;
  background: linear-gradient(136deg, #17344a 0%, #101f31 42%, #08121f 78%);
  box-shadow: 0 28px 100px #020709d9, inset 0 1px #bfeaff3d; isolation: isolate;
  font-family: inherit; text-align: left;
}
#pwa-install-dialog[open] { display: flex; flex-direction: column; }
#pwa-install-dialog::backdrop { background: #030b18b8; }
.install-trackline { position: absolute; inset: 0 0 auto; height: 5px; background: linear-gradient(90deg, var(--pwa-cyan) 0 26%, #6c8f9f 26% 30%, transparent 30% 42%, #e6a17a 42% 45%, var(--pwa-ember) 45% 100%); }
.install-close { position: absolute; z-index: 1; top: 12px; right: 12px; width: 44px; height: 44px; border: 1px solid #7395ab85; border-radius: 9px 3px 9px 3px; background: #0b1b27; color: #cce3ec; font-size: 27px; line-height: 1; display: grid; place-items: center; }
.install-header { flex: none; display: flex; align-items: center; gap: 18px; padding-inline-end: 42px; }
.install-icon { display: block; flex: none; width: 88px; height: 88px; border-radius: 18px; border: 1px solid #a7dbec45; box-shadow: 0 8px 22px #0006; }
.install-brand { min-width: 0; display: grid; gap: 7px; }
.install-brand span { color: var(--pwa-cyan); font-weight: 700; font-size: .72rem; letter-spacing: .09em; }
.install-brand b { font-family: 'Barlow Condensed', 'Avenir Next', 'Segoe UI', sans-serif; font-size: 1.75rem; line-height: 1.06; letter-spacing: .015em; font-style: italic; overflow-wrap: normal; }
.install-brand em { color: var(--pwa-ember); }
.install-body { min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: #729bad #14283a; }
.install-body h2 { margin: 22px 0 10px; font-size: 1.65rem; line-height: 1.14; font-weight: 800; letter-spacing: -.025em; text-wrap: balance; }
.install-body p { margin: 0; color: #c2d4df; line-height: 1.55; font-size: .95rem; }
.install-benefits { margin: 20px 0 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 9px; }
.install-benefits li { background: #142d40; color: #b2e7ff; border: 1px solid #456478; border-radius: 8px 3px 8px 3px; padding: 8px 12px; font-size: .82rem; line-height: 1.4; }
.install-benefits li::before { content: '✓'; color: var(--pwa-cyan); margin-inline-end: 6px; }
.install-guide { margin: 16px 0 0; padding: 0; list-style: none; counter-reset: steps; display: grid; gap: 8px; }
.install-guide li { counter-increment: steps; display: grid; grid-template-columns: 30px 1fr; gap: 10px; align-items: center; color: #d8e6ee; font-size: .88rem; line-height: 1.45; }
.install-guide li::before { content: counter(steps, decimal-leading-zero); color: var(--pwa-cyan); background: #233d4f; border: 1px solid #5d839b; border-radius: 7px 2px 7px 2px; min-height: 30px; display: grid; place-items: center; font-weight: 800; }
.install-actions { flex: none; display: flex; flex-wrap: wrap; justify-content: end; gap: 10px; margin-top: 24px; }
.install-actions button { min-height: 48px; padding: 12px 18px; border-radius: 9px 3px 9px 3px; line-height: 1.3; font-weight: 750; overflow-wrap: anywhere; }
.install-later { background: #101f2d; border: 1px solid #668498; color: #d8e6ee; }
.install-primary { display: flex; align-items: center; justify-content: center; gap: 12px; background: linear-gradient(150deg, #ffc38a, #ff865b); color: #201610; border: 1px solid #ffe0b5; box-shadow: inset 0 1px #fff7; }
.install-primary i { font-size: 1.5rem; line-height: .8; font-style: normal; }
#pwa-install-dialog .install-body:focus-visible { outline: 2px solid var(--pwa-cyan); outline-offset: -2px; }
#pwa-install-dialog button:focus-visible { outline: 2px solid var(--pwa-cyan); outline-offset: -4px; }
.install-primary:focus-visible { outline-color: #142231 !important; }
@media (hover: hover) { .install-actions button:hover, .install-close:hover { filter: brightness(1.13); } }
@media (max-width: 450px) {
  #pwa-install-dialog { padding: 21px 18px; }
  .install-icon { width: 68px; height: 68px; border-radius: 14px; }
  .install-header { gap: 12px; }
  .install-body h2 { margin-top: 18px; }
  .install-actions > button { flex: 1 1 auto; }
}
@media (max-width: 360px) {
  .install-header { flex-direction: column; align-items: flex-start; padding-inline-end: 0; }
  .install-brand { width: 100%; }
  .install-brand b { line-height: 1.12; }
}
@media (max-height: 500px) and (orientation: landscape) {
  #pwa-install-dialog { width: min(700px, calc(100% - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px))); padding: 18px 22px; }
  .install-header { padding-inline-end: 42px; }
  .install-icon { width: 58px; height: 58px; border-radius: 11px; }
  .install-body h2 { margin: 12px 0 6px; font-size: 1.4rem; }
  .install-guide { gap: 5px; margin-top: 10px; }
  .install-guide li { line-height: 1.3; }
  .install-actions { margin-top: 12px; }
  .install-benefits { margin-top: 10px; }
}
@media (forced-colors: active) {
  #pwa-install-dialog, .install-actions button, .install-close, .install-guide li::before, .install-benefits li { background: Canvas; color: CanvasText; border-color: ButtonText; }
  .install-brand span, .install-brand em, .install-body p, .install-guide li { color: CanvasText; }
  #pwa-install-dialog .install-body:focus-visible { outline: 2px solid var(--pwa-cyan); outline-offset: -2px; }
#pwa-install-dialog button:focus-visible { outline-color: Highlight !important; }
}
</style>
