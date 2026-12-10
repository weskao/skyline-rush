<script setup lang="ts">
import { computed } from 'vue';
import doorClosed from './assets/garage/doors/door-closed.png';
import doorOpen from './assets/garage/doors/door-open.png';

const props = defineProps<{
  locale: string;
  open: boolean;
  disabled: boolean;
}>();

const icon = computed(() => props.open ? doorOpen : doorClosed);
const copy = computed(() => props.locale === 'zh-TW' ? {
  label: '車門',
  state: props.open ? '開啟' : '關閉',
  action: props.open ? '關車門' : '開車門',
  flight: '飛行中',
  help: '飛行展示時無法開關車門，請先切回地面展示。',
} : {
  label: 'Doors',
  state: props.open ? 'Open' : 'Closed',
  action: props.open ? 'Close doors' : 'Open doors',
  flight: 'In flight',
  help: 'Switch back to ground preview to operate the doors.',
});
</script>

<template>
  <!-- garage-ui.ts owns this control's activation and synchronizes it with the model camera. -->
  <button id="garage-doors" class="garage-door-toggle" type="button" role="switch"
    aria-controls="garage-preview" :aria-checked="open" :aria-label="copy.label"
    :aria-description="disabled ? copy.help : undefined" :disabled="disabled"
    :title="disabled ? copy.help : copy.action">
    <img class="garage-door-icon" :src="icon" alt="" width="30" height="23" draggable="false">
    <span aria-hidden="true">{{ disabled ? copy.flight : copy.action }}</span>
    <span class="garage-door-state" aria-hidden="true">{{ copy.state }}</span>
  </button>
</template>

<style>
#garage-screen .garage-mode-controls .garage-door-toggle {
  min-inline-size: 44px;
  min-block-size: 44px;
  gap: 5px;
  touch-action: manipulation;
}
#garage-screen .garage-door-icon {
  inline-size: 30px;
  block-size: 23px;
  object-fit: contain;
  flex: none;
}
#garage-screen .garage-door-state {
  color: #a9bfd0;
  font-size: 10px;
}
#garage-screen .garage-door-toggle[aria-checked="true"] {
  border-color: #70d4ef;
  background: #173c50;
  color: #e4faff;
}
#garage-screen .garage-door-toggle[aria-checked="true"] .garage-door-state { color: #a5ecff; }
#garage-screen .garage-door-toggle:focus-visible {
  outline: 2px solid #ffd880;
  outline-offset: -3px;
}
#garage-screen .garage-door-toggle:disabled {
  color: #aebdca;
  border-color: #526577;
  background: #132332;
  cursor: not-allowed;
}
#garage-screen .garage-door-toggle:disabled .garage-door-icon { opacity: .58; filter: saturate(.4); }

@media (max-width: 430px) {
  #garage-screen .garage-door-state { display: none; }
  #garage-screen .garage-door-icon { inline-size: 25px; block-size: 19px; }
}
</style>
