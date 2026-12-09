<script setup lang="ts">
// In-game confirm (confirmDialog() in confirm-dialog.ts). Styled as the leave-race dialog; the safe choice is primary.
import { ref, watch } from 'vue';
import { confirmView, answerConfirm } from './confirm-dialog.ts';
import MotorsportArtIcon from './MotorsportArtIcon.vue';
import { icons, ICON_ATTRS } from './icons.ts';

const dialog = ref<HTMLDialogElement>();
watch(() => confirmView.open, open => {
  const el = dialog.value;
  if (open && !el?.open) el?.showModal();
  else if (!open && el?.open) el.close();
}, { flush: 'post' });
function onBackdrop(event: MouseEvent): void {
  const el = dialog.value!;
  if (event.target !== el) return;
  const { left, top, right, bottom } = el.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) answerConfirm(false);
}
</script>

<template>
  <!-- Keys stay inside the dialog, as on #leave-screen, so M/V/Esc never reach the race controls behind it. -->
  <dialog ref="dialog" id="confirm-dialog" class="history-screen leave-screen" aria-labelledby="confirm-title" aria-describedby="confirm-body" :data-tone="confirmView.tone"
    @close="answerConfirm(false)" @click="onBackdrop" @keydown.stop>
    <header class="confirm-heading">
      <span class="confirm-emblem"><MotorsportArtIcon :name="confirmView.tone === 'danger' ? 'warning' : 'info'"
        :size="32" :fallback="confirmView.tone === 'danger' ? '!' : 'i'" /></span>
      <h2 id="confirm-title">{{ confirmView.title }}</h2>
    </header>
    <div id="confirm-body">
      <p v-if="confirmView.body">{{ confirmView.body }}</p>
      <ul v-if="confirmView.points.length"><li v-for="point in confirmView.points" :key="point">{{ point }}</li></ul>
    </div>
    <div class="leave-actions">
      <button type="button" class="primary-button" id="confirm-cancel" autofocus @click="answerConfirm(false)"><span>{{ confirmView.cancel }}</span><svg v-bind="ICON_ATTRS" v-html="icons.arrow"></svg></button>
      <button type="button" class="controls-reset" id="confirm-accept" @click="answerConfirm(true)">{{ confirmView.confirm }}</button>
    </div>
  </dialog>
</template>

<style scoped>
/* One fact per line, left-aligned so a phone reader scans them; the action button is tinted as the one that changes something. */
#confirm-body ul { display: grid; gap: 8px; margin: 0 0 24px; padding: 0; list-style: none; text-align: left; color: #cad2d8; font-size: 14px; line-height: 1.5; }
#confirm-body li { display: flex; gap: 10px; text-wrap: pretty; }
#confirm-body li::before { content: ''; flex: none; width: 6px; height: 6px; margin-top: .55em; border-radius: 50%; background: var(--accent, #ffb15c); }
#confirm-dialog .confirm-heading {
  display: flex; align-items: center; justify-content: center; gap: 10px; margin: 0 0 10px;
}
#confirm-dialog .confirm-heading h2 { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.confirm-emblem { display: grid; flex: 0 0 40px; height: 40px; place-items: center; }
@media (forced-colors: none) {
  .confirm-emblem {
    border: 1px solid #71aacd; border-radius: 10px 4px 10px 4px;
    background: linear-gradient(155deg, #2e526e, #122137);
    box-shadow: inset 0 1px #def8ff47;
  }
  #confirm-dialog[data-tone="danger"] .confirm-emblem { border-color: #ec9f79; background: linear-gradient(155deg, #664437, #291f27); }
  #confirm-dialog[data-tone="danger"] #confirm-accept { color: #ffd1ba; border-color: #d48367; }
}
/* Short landscape phones: .history-screen caps the height at 100dvh - 64px and scrolls, which hid the second button.
   A wider box, a one-line title and side-by-side buttons fit 743x340 with slack (tests/toggle-feedback-browser.spec.js). */
@media (max-height: 500px) and (orientation: landscape) {
  #confirm-dialog { width: min(600px, calc(100% - 32px)); padding: 16px 24px; }
  #confirm-dialog h2 { font-size: clamp(23px, 4vw, 30px); margin-bottom: 10px; }
  #confirm-body ul { gap: 4px; margin-bottom: 14px; }
  .leave-actions { grid-template-columns: 1fr 1fr; }
}
</style>
