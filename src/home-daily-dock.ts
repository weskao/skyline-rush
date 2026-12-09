import { onMounted, onUnmounted, ref } from 'vue';

// Move the original node, not a copy: the daily race click handler and focus belong to that node.
export function useHomeDailyDock() {
  const docked = ref(false);
  let dispose: (() => void) | undefined;
  onMounted(() => {
    const portrait = window.matchMedia('(min-width: 360px) and (max-width: 760px) and (min-height: 800px) and (orientation: portrait)');
    const sync = () => { docked.value = portrait.matches && !document.body.hasAttribute('data-fold-axis'); };
    const fold = new MutationObserver(sync);
    fold.observe(document.body, { attributes: true, attributeFilter: ['data-fold-axis'] });
    portrait.addEventListener('change', sync);
    sync();
    dispose = () => { portrait.removeEventListener('change', sync); fold.disconnect(); };
  });
  onUnmounted(() => dispose?.());
  return docked;
}
