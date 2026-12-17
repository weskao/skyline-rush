<script setup lang="ts">
import CollectibleIcon from './CollectibleIcon.vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { garageStudioView, garageView } from './garage-view-state.ts';
import { PAINTS } from './appearance.ts';
import type { QualityTier } from './vfx-settings.ts';
import type { SkinId } from './garage-skin-catalog.ts';
import type { createGarageDriftPreview } from './garage-drift-preview.ts';

const props = defineProps<{ skin: SkinId; locale: string; label: string; poster: string }>();
const canvas = ref<HTMLCanvasElement>();
const model = ref<string | null>(null);
const ready = ref(false), allowed = ref(true), paused = ref(false), reduced = ref(false);
const title = computed(() => props.locale === 'zh-TW' ? '甩尾實景預覽' : 'Live drift preview');
const action = computed(() => props.locale === 'zh-TW' ? (paused.value ? '播放' : '暫停') : (paused.value ? 'Play' : 'Pause'));
const replayLabel = computed(() => props.locale === 'zh-TW' ? '重播' : 'Replay');
let stage: ReturnType<typeof createGarageDriftPreview> | undefined;
let media: MediaQueryList, seen: IntersectionObserver, sized: ResizeObserver, settings: MutationObserver;
const quality = ref<QualityTier>('high');
let live = true, warmed = false, visible = false, frame = 0, last = 0, elapsed = 0;

function draw(now: number) {
  frame = 0;
  if ((!visible && ready.value) || !stage || !allowed.value || document.hidden) return;
  if (!last || now - last >= 31 || paused.value || reduced.value) {
    if (last && !paused.value && !reduced.value) elapsed += Math.min(.06, (now - last) / 1000);
    last = now;
    stage.draw(elapsed, reduced.value || (paused.value && !ready.value), quality.value);
    ready.value = true;
  }
  if (!paused.value && !reduced.value) schedule();
}
function schedule() {
  if (!frame && warmed && (visible || !ready.value)) frame = requestAnimationFrame(draw);
}
function sync() {
  allowed.value = document.body.dataset.vfxEnabled !== 'false';
  const tier = document.body.dataset.vfxQuality;
  quality.value = tier === 'low' || tier === 'medium' || tier === 'ultra' ? tier : 'high';
  reduced.value = media.matches || document.body.classList.contains('vfx-comfort');
  last = 0;
  schedule();
}
function pause() { paused.value = !paused.value; last = 0; schedule(); }
function resize() {
  const element = canvas.value;
  if (element && stage) stage.resize(element.clientWidth, element.clientHeight);
  schedule();
}
function restart() {
  stage?.setSkin(props.skin);
  elapsed = 0;
  last = 0;
  schedule();
}
function replay() { paused.value = false; restart(); }

onMounted(async () => {
  media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  settings = new MutationObserver(sync);
  settings.observe(document.body, { attributes: true,
    attributeFilter: ['data-vfx-enabled', 'data-vfx-quality', 'class'] });
  sync();
  try {
    const { createGarageDriftPreview } = await import('./garage-drift-preview.ts');
    if (!live || !canvas.value) return;
    stage = createGarageDriftPreview(canvas.value, garageStudioView.car, PAINTS[garageView.selected] ?? PAINTS.pearl);
    await stage.warmed;
    if (!live) return;
    warmed = true;
    void stage.loaded.then(id => { if (live) { model.value = id; schedule(); } });
    restart();
    resize();
    seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; last = 0; resize(); });
    sized = new ResizeObserver(resize);
    seen.observe(canvas.value);
    sized.observe(canvas.value);
  } catch { /* Keep the static artwork when a live context is unavailable. */ }
});
watch(() => props.skin, restart);
onBeforeUnmount(() => {
  live = false;
  media?.removeEventListener('change', sync);
  document.removeEventListener('visibilitychange', sync);
  seen?.disconnect();
  sized?.disconnect();
  settings?.disconnect();
  cancelAnimationFrame(frame);
  stage?.dispose();
});
</script>

<template>
  <figure class="garage-drift-preview" :data-drift-preview="skin" :data-live="ready && allowed"
    :data-car-model="model" :data-quality="quality" :data-motion="paused || reduced ? 'paused' : 'running'" :aria-label="title + ' · ' + label">
    <div class="garage-drift-stage">
      <canvas ref="canvas" :class="{ hidden: !ready || !allowed }" aria-hidden="true" />
      <img v-if="!ready || !allowed" :src="poster" alt="" width="96" height="96">
    </div>
    <figcaption>
      <span><small>{{ title }}</small><strong>{{ label }}</strong></span>
      <div v-if="ready && allowed && !reduced" class="drift-preview-controls">
        <button class="drift-playback" type="button" :data-paused="paused"
          :aria-label="action + ' · ' + title" :title="action" @click="pause">
          <CollectibleIcon :name="paused ? 'play' : 'pause'" />
        </button>
        <button class="drift-playback drift-replay" type="button"
          :aria-label="replayLabel + ' · ' + title" @click="replay">{{ replayLabel }}</button>
      </div>
    </figcaption>
  </figure>
</template>

<style scoped>
.garage-drift-preview {
  margin: 0 0 12px; border-radius: 12px; color: #ecf5ff;
  background: linear-gradient(145deg, #192e40, #101b2a);
  box-shadow: inset 0 0 0 1px #45647a;
}
.garage-drift-stage {
  position: relative; inline-size: 100%; aspect-ratio: 1.88;
  min-block-size: 108px; max-block-size: min(222px, 42dvh);
  border-radius: 12px 12px 0 0; background: #121b28;
}
.garage-drift-stage canvas {
  position: absolute; inset: 0; display: block; width: 100%; height: 100%; border-radius: inherit;
}
.garage-drift-stage canvas.hidden { opacity: 0; }
.garage-drift-stage img { position: absolute; inset: 0; margin: auto; }
figcaption {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  min-height: 54px; padding: 5px 8px 5px 12px; border-top: 1px solid #45647a;
}
figcaption span { display: grid; gap: 2px; min-inline-size: 0; overflow-wrap: anywhere; }
figcaption small { color: #b6cfdf; font-size: .75rem; }
figcaption strong { line-height: 1.2; }
.drift-preview-controls { display: flex; flex: none; gap: 6px; }
.drift-playback {
  --rim: #66859b; --face: #254f67; --edge: #93d9ed;
  position: relative; display: grid; place-items: center; flex: 0 0 44px;
  width: 44px; height: 44px; box-sizing: border-box; padding: 0; color: #e9f9ff;
  border: 1px solid var(--rim); border-radius: 50%;
  background: radial-gradient(ellipse at 38% 18%, var(--face), #101f30 74%);
  box-shadow: inset 0 1px 1px #c8f4ff36, inset 0 -2px 4px #0007, 0 3px 8px #050d16a8;
}
.drift-replay {
  flex: none; width: auto; min-width: 44px; padding-inline: 10px; border-radius: 10px;
  font-size: .75rem; font-weight: 600; line-height: 1.15; white-space: nowrap;
}
.drift-playback[data-paused="true"] { --rim: #60b5d1; --face: #2b7692; --edge: #b7f3ff; }
.drift-playback::before {
  content: ''; position: absolute; inset: 4px; border: 1px solid #b6ebff26;
  border-radius: inherit; pointer-events: none;
}
@media (hover: hover) {
  .drift-playback:hover { border-color: var(--edge); }
}
.drift-playback:active { box-shadow: inset 0 2px 5px #000a; }
.drift-playback:focus-visible { outline: 2px solid #a3edff; outline-offset: 2px; }
</style>
