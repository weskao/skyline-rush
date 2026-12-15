<template>
  <button type="button" class="garage-skin-action"><slot /></button>
</template>

<style scoped>
.garage-skin-action {
  display: block; min-height: 44px; width: 100%; border-radius: 10px 4px 10px 4px;
  border: 1px solid hsl(var(--card-hue) 57% 62% / .64);
  background: linear-gradient(125deg, hsl(var(--card-hue) 46% 26%), hsl(var(--card-hue) 55% 16%));
  color: #f4fdff; font-size: 12px; font-weight: 800; letter-spacing: .04em;
  text-shadow: 0 1px 2px #0008; box-shadow: inset 0 1px #ffffff21, 0 3px 9px #0005;
  cursor: pointer; transition: background .18s ease, filter .18s ease;
}
.garage-skin-action:disabled {
  background: linear-gradient(135deg, #223648, #142334); border-color: #456175;
  /* The disabled action is also the only status label; don't fade its text. */
  color: #b7cbd8; cursor: not-allowed; box-shadow: none; opacity: 1;
}
.garage-skin-action:focus-visible { outline: 3px solid #74ebff; outline-offset: 2px; }
.garage-skin-card[data-state="equipped"] .garage-skin-status { color: var(--garage-state-equipped-ink); border-color: var(--garage-state-equipped-edge); background: var(--garage-state-equipped-fill); }
@media (hover: hover) and (pointer: fine) {
  .garage-skin-action:enabled:hover { filter: brightness(1.11); }
}
.garage-skin-action :deep(svg) { width: 13px; height: 13px; margin-right: 3px; vertical-align: -2px; }
</style>
