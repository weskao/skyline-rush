<script setup lang="ts">
import CollectibleIcon from './CollectibleIcon.vue';
import { computed, useTemplateRef } from 'vue';

const props = defineProps<{
  kind: 'redeem' | 'purchase';
  locale?: string;
  item?: string;
  disabled?: boolean;
  pending?: boolean;
}>();
const labels = { redeem: { en: 'Redeem', 'zh-TW': '兌換' }, purchase: { en: 'Buy', 'zh-TW': '購買' } } as const;
const label = computed(() => labels[props.kind][props.locale === 'zh-TW' ? 'zh-TW' : 'en']);
const button = useTemplateRef<HTMLButtonElement>('button');
defineExpose({ focus: (options?: FocusOptions) => button.value?.focus(options) });
</script>

<template>
  <button ref="button" type="button" class="store-action-button" :disabled="disabled"
    :aria-busy="pending || undefined" :aria-label="item ? label + ' ' + item : undefined">
    <CollectibleIcon :name="pending ? 'pending' : disabled ? 'locked' : kind === 'redeem' ? 'gift' : 'cart'" />
    <span><slot>{{ label }}</slot></span>
  </button>
</template>

<style scoped>
.store-action-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  --collectible-gap: 0px;
  min-width: 0;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid var(--garage-action-button-edge);
  border-radius: 4px 10px 4px 10px;
  background: var(--garage-action-button-face);
  color: var(--garage-action-button-ink);
  box-shadow: var(--garage-action-button-glow);
  cursor: pointer;
  font-family: inherit;
  font-size: 13px;
  font-weight: 800;
  line-height: 1.2;
  overflow-wrap: anywhere;
  touch-action: manipulation;
}
.store-action-button:focus-visible { outline: 3px solid #ffd0b4; outline-offset: 2px; }
@media (hover: hover) {
  .store-action-button:enabled:hover { border-color: #ffb08a; box-shadow: 0 0 16px #ff82488c, inset 0 0 12px #ff82483d; }
}
.store-action-button:enabled:active { background: linear-gradient(180deg, #5a2b12, #33190b); }
.store-action-button:disabled {
  border-color: #4a6273;
  background: #13212d;
  color: #bdcadd;
  box-shadow: none;
  cursor: not-allowed;
  opacity: 1;
}
</style>
<style src="./garage-design-tokens.css"></style>
