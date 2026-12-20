<script setup lang="ts">
import { ref, watch } from 'vue';
import { GARAGE_RELEASE_MODE } from '#garage-release-config';

const props = defineProps<{ locale: string; active?: boolean }>();
// Trial terms sit behind the info button so the category bar can lead the panel.
const termsOpen = ref(false);
const termsTrigger = ref<HTMLButtonElement>();
const termsPanel = ref<HTMLElement>();
watch(() => props.active, active => { if (!active) termsOpen.value = false; });
watch(termsOpen, (open, _, onCleanup) => {
  if (!open || !termsTrigger.value) return;
  const doc = termsTrigger.value.ownerDocument;
  const dismissOutside = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const path = event.composedPath();
    if (termsTrigger.value && path.includes(termsTrigger.value)) return;
    if (termsPanel.value && path.includes(termsPanel.value)) return;
    termsOpen.value = false;
  };
  const dismissEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    termsOpen.value = false;
    termsTrigger.value?.focus({ preventScroll: true });
  };
  doc.addEventListener('pointerdown', dismissOutside, true);
  doc.addEventListener('keydown', dismissEscape, true);
  onCleanup(() => {
    doc.removeEventListener('pointerdown', dismissOutside, true);
    doc.removeEventListener('keydown', dismissEscape, true);
  });
});
</script>

<template>
  <button id="garage-vfx-info" type="button" class="garage-vfx-info" ref="termsTrigger" :aria-expanded="termsOpen" aria-controls="garage-vfx-terms"
    :aria-label="locale === 'zh-TW' ? '特效試用說明' : 'About VFX trials'" @click="termsOpen = !termsOpen">
    <span aria-hidden="true">i</span>
  </button>
  <div id="garage-vfx-terms" :data-open="termsOpen" ref="termsPanel" class="garage-vfx-terms"
    :aria-hidden="!termsOpen" :inert="!termsOpen">
    <div class="garage-vfx-terms-clip">
      <div class="garage-vfx-terms-content">
        <p>{{ GARAGE_RELEASE_MODE === 'trial' ? (locale === 'zh-TW' ? '點選卡片即可在車上預覽。免費試用期間可暫時裝備，重新載入後記住此帳號最後的選擇；不代表永久擁有，試用結束後會還原為預設。' : 'Tap a card to preview it on the car. Free trial: equip it for now and your last pick is remembered on reload for this account. This is not ownership; it returns to default when the trial ends.') : (locale === 'zh-TW' ? '預覽不會解鎖外觀。裝備需要有效擁有權。' : 'Preview does not unlock skins. Equip requires ownership.') }}</p>
        <p>{{ locale === 'zh-TW' ? '特效僅改變外觀，不影響速度、獎勵或舊有車漆。' : 'Cosmetics only. Speed, rewards and existing paints are unchanged.' }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.garage-vfx-info {
  box-sizing: border-box; display: grid; place-items: center;
  inline-size: 44px; block-size: 44px; padding: 0;
  border: 1px solid #4b7894; border-radius: 50%;
  background: radial-gradient(circle at 40% 25%, #2e5670, #10222f 70%);
  box-shadow: inset 0 1px #ffffff26, 0 2px 6px #0007;
  color: #cdeffd; font: italic 800 16px/1 Georgia, serif; cursor: pointer;
}
.garage-vfx-info[aria-expanded="true"] { border-color: #74ebff; color: #fff; box-shadow: inset 0 1px #ffffff26, 0 0 10px #2bd4ff66; }
.garage-vfx-info:active { box-shadow: inset 0 2px 5px #000a; }
.garage-vfx-info:focus-visible { outline: 3px solid #74ebff; outline-offset: 2px; }
.garage-vfx-terms {
  display: grid; grid-column: 1 / -1; grid-template-rows: 0fr; min-inline-size: 0;
  visibility: hidden; opacity: 0;
}
.garage-vfx-terms[data-open="true"] { grid-template-rows: 1fr; visibility: visible; opacity: 1; }
.garage-vfx-terms-clip { min-block-size: 0; overflow: clip; }
.garage-vfx-terms-content {
  margin-block-start: 6px; padding: 7px 10px; border: 1px solid #315875; border-radius: 9px;
  background: #0e1c2a; color: #c2d4e3; font-size: 12px; line-height: 1.45;
  overflow-wrap: anywhere;
  /* Popover feel: the card grows out of the info button (top inline-end) and shrinks back into it. */
  transform-origin: 100% 0; transform: scale(.86);
}
.garage-vfx-terms[data-open="true"] .garage-vfx-terms-content { transform: none; }
/* Owner, 2026-12-20: open and close run at 1.3× the earlier speed (each time = old ÷ 1.3).
   Keep the zero-height row mounted so the first tap has a real start value.
   Delay visibility only while closing; inert/aria-hidden change immediately. */
@media (prefers-reduced-motion: no-preference) and (forced-colors: none) {
  .garage-vfx-terms {
    transition: grid-template-rows 115ms ease-in, opacity 92ms ease-in, visibility 0ms linear 115ms;
  }
  .garage-vfx-terms[data-open="true"] {
    transition: grid-template-rows 138ms ease-out, opacity 115ms ease-out, visibility 0ms;
  }
  .garage-vfx-terms-content { transition: transform 115ms ease-in; }
  .garage-vfx-terms[data-open="true"] .garage-vfx-terms-content { transition: transform 169ms cubic-bezier(.2, .9, .3, 1); }
  :global(body:is(.vfx-comfort, [data-vfx-enabled="false"]) :is(.garage-vfx-terms, .garage-vfx-terms-content)) { transition: none; }
}
.garage-vfx-terms p { margin: 0; }
.garage-vfx-terms p + p { margin-top: 4px; }
</style>
