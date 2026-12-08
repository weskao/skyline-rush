<script setup lang="ts">
import { onScopeDispose, ref, watch } from 'vue';
import { onLocaleChange } from './i18n.ts';

const props = defineProps<{ track: string }>();
const mount = ref<HTMLElement>();
let relabel: (() => void) | undefined;
const unsubscribe = onLocaleChange(() => relabel?.());
watch([() => props.track, mount], async ([track, target], _, cleanup) => {
  if (!target) return;
  let live = true;
  let dispose: (() => void) | undefined;
  cleanup(() => { live = false; relabel = undefined; dispose?.(); });
  try {
    const [{ createRouteMap }, { raceTrack }] = await Promise.all([import('./route-map.ts'), import('./race-tracks.ts')]);
    if (!live || !raceTrack(track)) return;
    const map = createRouteMap(track);
    relabel = map.relabel;
    dispose = map.destroy;
    target.replaceChildren(map.element);
  } catch { /* The optional course preview never blocks access to saved records. */ }
}, { flush: 'post' });
onScopeDispose(() => unsubscribe());
</script>

<template>
  <div ref="mount" class="history-course-preview" :data-preview-track="props.track"></div>
</template>
