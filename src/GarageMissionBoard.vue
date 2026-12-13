<script setup lang="ts">
import CollectibleIcon from './CollectibleIcon.vue';
import GarageArtworkImage from './GarageArtworkImage.vue';
import { computed, inject, onMounted, onUnmounted, ref, watch } from 'vue';
import Wave3DemoArt from './Wave3DemoArt.vue';
import { formatDate, getLocale, onLocaleChange } from './i18n.ts';
import { WAVE3_PREVIEW_CATALOG, filterWave3PreviewItems } from './garage-wave3-preview-catalog.ts';
import type { Wave3PreviewItem } from './garage-wave3-preview-catalog.ts';
import { MISSION_DEFINITIONS, missionPeriodBounds, missionPeriodId, missionStatus, trophyTier } from './wave3-demo-missions.ts';
import { demoCurrencyLabel, demoPersistenceLabel, formatDemoReward } from './wave3-currency-view.ts';
import { currencyIcon } from './collectible-icons.ts';
import { demoMissionBonus } from './wave3-demo-settlement.ts';
import type { DemoCurrency, Wave3ExperiencePort, ExperienceSnapshot, MissionProgress } from './wave3-experience-contract.ts';

import { presentAcquisition } from './acquisition-reveal.ts';
import { demoAcquisitionId, demoAcquisitionItems, missionTrophy } from './acquisition-demo-items.ts';
import { sameDemoScope } from './wave3-experience-contract.ts';

const props = defineProps<{ experience?: Wave3ExperiencePort | null }>();
const locale = ref(getLocale());
const emit = defineEmits<{ claimable: [count: number] }>();
const cue = inject<(name: string) => void>('game-audio-cue', () => {});
const snapshot = ref<ExperienceSnapshot | null>(null);
const now = ref(Date.now());
const feedback = ref('');
const catalog = WAVE3_PREVIEW_CATALOG['garage-rewards-and-missions'];
const missions = filterWave3PreviewItems('garage-rewards-and-missions', 'mission');
const trophies = filterWave3PreviewItems('garage-rewards-and-missions', 'trophy');
const title = (item: Wave3PreviewItem) => item.name[locale.value];
const label = (en: string, zh: string) => locale.value === 'zh-TW' ? zh : en;
const asset = (id: string) => import.meta.env.BASE_URL + 'feature-assets/garage-rewards-and-missions/raster/' + id + '@3x.webp';
const available = computed(() => snapshot.value?.mode === 'local-demo' &&
  snapshot.value.authority === 'local' && snapshot.value.syncState === 'local-only');
const progressNotice = computed(() => {
  if (snapshot.value?.persistence === 'firestore') return label(
    'Trial progress and trophies are saved to your account and can be reset.',
    '試玩進度與獎盃會儲存至此帳號，可重設。');
  if (snapshot.value?.persistence === 'memory-only') return label(
    'Trial progress and trophies are kept for this session.',
    '試玩進度與獎盃只保留在本次頁面。');
  return label('Demo progress and trophies are local, disposable and resettable.',
    '試玩進度與獎盃僅儲存在本機，可重設。');
});
const progressOf = (id: string): MissionProgress | null =>
  available.value ? snapshot.value?.missions[id] ?? null : null;
const stateOf = (id: string) => missionStatus(progressOf(id));
const progressValue = (id: string) => Math.max(0, Math.min(progressOf(id)?.progress ?? 0, progressOf(id)?.goal ?? 0));
const goalValue = (id: string) => progressOf(id)?.goal ?? MISSION_DEFINITIONS.find(d => d.id === id)?.goal ?? 1;
const statusName = (id: string) => ({
  'not-started': label('Not started', '尚未開始'),
  'in-progress': label('In progress', '進行中'),
  completed: label('Completed', '已完成'),
  claimable: label('Claimable', '可領取'),
  claimed: label('Demo claimed', '試玩已領取'),
  unavailable: label('Unavailable', '尚未開放'),
})[stateOf(id)];
const periodRows = computed(() => MISSION_DEFINITIONS.map(def => ({
  ...def, art: missions.find(item => item.id === 'mission-' + def.family)!,
})));
const resetSchedule = computed(() => {
  const { dayStart, weekStart } = missionPeriodBounds(now.value);
  const dayMs = 86400000;
  const dateOptions = { timeZone: 'UTC', month: locale.value === 'zh-TW' ? 'numeric' : 'short', day: 'numeric' } as const;
  return [
    { label: label('Daily', '每日'), date: new Date(dayStart + dayMs), options: dateOptions },
    { label: label('Weekly', '每週'), date: new Date(weekStart + 7 * dayMs), options: { ...dateOptions, weekday: 'short' as const } },
  ].map(({ label, date, options }) => ({
    label, datetime: date.toISOString(), date: formatDate(date, options, locale.value),
  }));
});
const claimableCount = computed(() => [...missions, ...periodRows.value]
  .filter(item => stateOf(item.id) === 'claimable').length);
watch(claimableCount, count => emit('claimable', count), { immediate: true });
const earnedCount = computed(() => available.value ? missions.filter(m => progressOf(m.id)?.claimed).length : 0);
const earnedTier = computed(() => trophyTier(earnedCount.value));
const TROPHY_LEVELS: Readonly<Record<string, number>> =
  { 'trophy-bronze': 1, 'trophy-silver': 2, 'trophy-gold': 3, 'trophy-platinum': 4 };
async function claim(id: string): Promise<void> {
  if (!available.value || stateOf(id) !== 'claimable' || !props.experience) return;
  const port = props.experience;
  const scope = port.getOperationScope();
  const result = await port.claimMission(id, missionPeriodId(id, snapshot.value!.updatedAt), scope);
  if (port !== props.experience || !sameDemoScope(scope, port.getOperationScope())) return;
  snapshot.value = result.snapshot;
  if (result.status !== 'completed') cue('action-unavailable');
  if (result.status === 'completed' && result.operationId) {
    const trophy = missionTrophy(id, result.snapshot);
    presentAcquisition({ id: demoAcquisitionId('mission', scope, result.operationId),
      items: [...(trophy ? [trophy] : []), ...demoAcquisitionItems(result)] });
  }
  feedback.value = result.status === 'completed'
    ? formatDemoReward({ points: result.deltaDemoPoints, coins: result.deltaDemoCoins,
        diamonds: result.deltaDemoDiamonds }, locale.value)
    : result.status === 'expired'
      ? label('This challenge has expired. Check the current challenges.', '此挑戰已過期，請查看目前的挑戰。')
      : label('Demo claim unavailable or already processed.', '試玩領取尚未開放或已處理。');
}
/** One chip per currency a claim pays: amount, icon and the currency name for assistive tech. */
function missionReward(id: string) {
  const delta: Record<DemoCurrency, number> = { points: progressOf(id)?.rewardDemoPoints ?? 0, ...demoMissionBonus(id) };
  return (Object.keys(delta) as DemoCurrency[]).filter(currency => delta[currency] > 0).map(currency => ({
    currency, amount: delta[currency], icon: currencyIcon[currency],
    name: demoCurrencyLabel(currency, locale.value),
  }));
}
let stopLocale: (() => void) | undefined;
let stopExperience: (() => void) | undefined;
let minuteTimer: ReturnType<typeof setInterval> | undefined;
watch(() => props.experience, port => {
  stopExperience?.();
  snapshot.value = port?.getSnapshot() ?? null;
  stopExperience = port?.subscribe(next => { snapshot.value = next; feedback.value = ''; });
  feedback.value = '';
}, { immediate: true });
onMounted(() => {
  locale.value = getLocale();
  stopLocale = onLocaleChange(next => { locale.value = next; });
  minuteTimer = setInterval(() => {
    now.value = Date.now();
    snapshot.value = props.experience?.getSnapshot() ?? null;
  }, 60000);
});
onUnmounted(() => { stopLocale?.(); stopExperience?.(); clearInterval(minuteTimer); });
</script>

<template>
  <section class="garage-mission-board" aria-labelledby="garage-missions-title"
    :data-mission-state="available ? 'local-demo' : 'unavailable'"
    :data-rewards-authority="available ? 'local-demo' : 'not-connected'">
    <div class="garage-mission-heading">
      <h3 id="garage-missions-title">{{ label('Mission center', '任務中心') }}</h3>
      <span class="garage-mission-coming">{{ available ? demoPersistenceLabel(snapshot?.persistence, locale) : label('Coming soon', '尚未開放') }}</span>
    </div>
    <p class="garage-mission-notice">{{ progressNotice }}</p>
    <div class="garage-mission-grid">
      <article v-for="item in missions" :key="item.id" class="garage-mission-card"
        :data-mission-id="item.id" :data-mission-state="stateOf(item.id)">
        <GarageArtworkImage :src="asset(item.id)" :size="catalog.cssSize" :image-id="item.id"
          :alt="title(item)" :fallback-text="title(item)" />
        <div class="garage-mission-meta">
          <h4>{{ title(item) }}</h4>
          <span class="garage-mission-status">{{ statusName(item.id) }}</span>
          <progress :value="progressValue(item.id)" :max="goalValue(item.id)"
            :aria-label="title(item) + ': ' + progressValue(item.id) + ' / ' + goalValue(item.id)" />
          <small>{{ label('Demo progress', '試玩進度') }} {{ progressValue(item.id) }} / {{ goalValue(item.id) }}</small>
          <small v-if="available" class="mission-reward">
            <span v-for="chip in missionReward(item.id)" :key="chip.currency" class="period-chip" :data-currency="chip.currency"
              role="img" :aria-label="'+' + chip.amount + ' ' + chip.name">
              +{{ chip.amount }}<CollectibleIcon :name="chip.icon" />
            </span>
          </small>
          <button v-if="stateOf(item.id) === 'claimable'" class="garage-mission-claim" type="button"
            :aria-label="label('Claim demo reward', '領取試玩獎勵') + ': ' + title(item)" @click="claim(item.id)">
            <Wave3DemoArt id="demo-claim" control-art="gift-panel" />
            <span>{{ label('Claim demo reward', '領取試玩獎勵') }}</span>
          </button>
          <Wave3DemoArt v-else-if="stateOf(item.id) === 'claimed'" id="demo-claim" control-art="check-panel"
            :alt="label('Demo claimed', '試玩已領取')" />
        </div>
      </article>
    </div>
    <p class="garage-mission-feedback" role="status" aria-live="polite">{{ feedback }}</p>
    <div class="garage-mission-heading garage-period-heading">
      <h4>{{ label('Daily & weekly challenges', '每日／每週挑戰') }}</h4>
      <span class="garage-mission-coming">{{ label('Device clock · unverified', '裝置時間 · 未驗證') }}</span>
    </div>
    <p class="garage-mission-notice garage-period-reset">
      <strong>{{ label('Reset', '重設') }} 00:00 UTC</strong>
      <span v-for="reset in resetSchedule" :key="reset.label">
        {{ ' ' + reset.label }} <time :datetime="reset.datetime">{{ reset.date }}</time>
      </span>
    </p>
    <div class="garage-period-grid">
      <article v-for="item in periodRows" :key="item.id" class="garage-period-card"
        :data-mission-id="item.id" :data-mission-state="stateOf(item.id)">
        <strong class="period-title">{{ title(item.art) }} · {{ item.cadence === 'daily' ? label('Daily', '每日') : label('Weekly', '每週') }}</strong>
        <small class="period-count">{{ progressValue(item.id) }} / {{ goalValue(item.id) }}</small>
        <progress :value="progressValue(item.id)" :max="goalValue(item.id)"
          :aria-label="title(item.art) + ' ' + (item.cadence === 'daily' ? label('Daily', '每日') : label('Weekly', '每週')) + ': ' + progressValue(item.id) + ' / ' + goalValue(item.id)" />
        <small class="period-status"><CollectibleIcon v-if="stateOf(item.id) === 'claimed'" name="check" />{{ statusName(item.id) }}</small>
        <small v-if="available" class="period-reward">
          <span v-for="chip in missionReward(item.id)" :key="chip.currency" class="period-chip" :data-currency="chip.currency"
            role="img" :aria-label="'+' + chip.amount + ' ' + chip.name">
            +{{ chip.amount }}<CollectibleIcon :name="chip.icon" />
          </span>
        </small>
        <button v-if="stateOf(item.id) === 'claimable'" class="garage-mission-claim period-claim" type="button"
          @click="claim(item.id)">
          <Wave3DemoArt id="demo-claim" control-art="gift-panel" />
          <span>{{ label('Claim demo reward', '領取試玩獎勵') }}</span>
        </button>
      </article>
    </div>
    <div class="garage-mission-heading garage-trophy-heading">
      <h4 id="garage-trophies-title">{{ label('Demo trophy showcase', '試玩獎盃展示') }}</h4>
      <span class="garage-mission-coming">{{ label('Not official achievements', '非正式成就') }}</span>
    </div>
    <div class="garage-trophy-grid" role="list" aria-labelledby="garage-trophies-title"
      :data-demo-tier="earnedTier">
      <figure v-for="item in trophies" :key="item.id" class="garage-trophy-card"
        :data-trophy-id="item.id"
        :data-trophy-state="available && earnedCount >= (TROPHY_LEVELS[item.id] ?? 5) ? 'demo-earned' : 'display-only'"
        role="listitem">
        <GarageArtworkImage :src="asset(item.id)" :size="catalog.cssSize" :image-id="item.id"
          :alt="title(item)" :fallback-text="title(item)" />
        <figcaption><strong>{{ title(item) }}</strong>
          <small>{{ available && earnedCount >= (TROPHY_LEVELS[item.id] ?? 5)
            ? label('Demo milestone', '試玩里程碑') : label('Display only', '僅供展示') }}</small>
        </figcaption>
      </figure>
    </div>
  </section>
</template>

<style scoped>
.garage-mission-board { box-sizing:border-box; min-width:0; margin:16px 0; padding:12px; border:1px solid var(--garage-surface-edge);
  border-radius:14px 6px 14px 6px; color:#e7f5ff; background:var(--garage-surface-panel); box-shadow:var(--garage-surface-glow); }
.garage-mission-heading { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
.garage-mission-heading h3 { display:flex; align-items:center; gap:8px; margin:0; font-size:16px; }
.garage-mission-heading h3::before { content:''; inline-size:4px; block-size:16px; flex:none; border-radius:1px;
  background:var(--garage-action); transform:skewX(-18deg); box-shadow:0 0 6px #ff824880; }
.garage-mission-coming { padding:4px 9px; border-radius:30px; font-size:11px; background:var(--garage-surface-card); color:var(--garage-hover-ink); border:1px solid var(--garage-surface-edge); }
.garage-mission-notice { margin:8px 0 12px; font-size:12px; line-height:1.55; color:#b7cee7; }
.garage-mission-grid { display:grid; grid-template-columns:minmax(0,1fr); gap:10px; container-type:inline-size; }
.garage-mission-card { display:flex; gap:9px; align-items:center; min-width:0; padding:10px;
  border:1px solid var(--garage-surface-edge); border-radius:4px 12px 4px 12px; background:var(--garage-surface-card); }
.garage-mission-card :deep(.artwork-img) { flex:0 0 96px; object-fit:contain; }
.garage-mission-meta { flex:1; min-width:0; display:flex; flex-direction:column; gap:5px; }
.garage-mission-meta h4 { margin:0; font-size:13px; overflow-wrap:anywhere; }
.garage-mission-status, .garage-mission-meta small { color:#abbfd5; font-size:11px; }
 .garage-mission-progress { height:7px; border:1px dashed #4f7184; border-radius:8px; background:#10222f; }
.garage-trophy-heading { margin-top:16px; }
.garage-trophy-heading h4 { margin:0; font-size:15px; }
/* Four trophies as a 2x2 block; 3px side padding keeps the 96px art whole in the 214px tablet column. */
.garage-trophy-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; margin-top:8px; }
.garage-trophy-card { min-width:0; margin:0; padding:7px 3px 8px; display:flex; flex-direction:column; align-items:center; gap:4px;
  border:1px solid var(--garage-surface-edge); border-radius:4px 12px 4px 12px; background:radial-gradient(circle at 50% 30%,#24465a,#0c1a26 74%); }
.garage-trophy-card :deep(.artwork-img) { object-fit:contain; max-width:100%; }
.garage-trophy-card figcaption { display:grid; gap:1px; min-width:0; line-height:1.25; text-align:center; overflow-wrap:anywhere; }
.garage-trophy-card strong { font-size:12px; }
.garage-trophy-card small { font-size:11px; color:#afc5dc; }
/* Concept board: a roomy row puts the claim button or claimed mark at the row's end. */
@container (min-width: 440px) {
  .garage-mission-meta { display:grid; grid-template-columns:minmax(0,1fr) auto; column-gap:12px; row-gap:5px; align-items:center; }
  .garage-mission-meta > * { grid-column:1; }
  .garage-mission-meta > :is(.garage-mission-claim, .wave3-demo-art) { grid-column:2; grid-row:1 / span 6; align-self:center; }
}
@media (prefers-reduced-motion:reduce) { .garage-mission-card, .garage-mission-card * { animation:none!important; transition:none!important; } }

.garage-mission-card progress,.garage-period-card progress {display:block;width:100%;height:10px;accent-color:var(--garage-selection)}
.garage-mission-claim {display:flex;flex-direction:column;align-items:center;gap:3px;min-height:44px;border:1px solid var(--garage-action-button-edge);border-radius:4px 10px 4px 10px;background:var(--garage-action-button-face);color:var(--garage-action-button-ink);box-shadow:var(--garage-action-button-glow);font-weight:800;cursor:pointer;padding:8px}
.garage-mission-claim:disabled{border-color:#4a6273;background:#13212d;color:#bdcadd;box-shadow:none;cursor:not-allowed}
.garage-mission-claim:focus-visible{outline:3px solid #ffd0b4;outline-offset:2px}
.garage-mission-feedback {font-size:12px;min-height:1em;color:#a6f5d8;font-weight:750;font-variant-numeric:tabular-nums}
.garage-period-heading {margin-top:16px}
.garage-period-reset { display:flex; flex-wrap:wrap; gap:2px 12px; margin:4px 0 8px; }
.garage-period-reset > * { white-space:nowrap; }
.garage-period-reset strong { color:#e7f5ff; }
.garage-period-reset time { font-variant-numeric:tabular-nums; }
/* Quest card: title | count, bar | status, reward chips, claim. Two cards per row on phones.
   Each part takes its columns from its own class and its row from document order: never place a part by
   sibling position or a fixed row, or a line added later lands on another (the reward sat on the title). */
.garage-period-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:7px}
.garage-period-card{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;align-content:start;gap:4px 8px;min-width:0;border:1px solid var(--garage-surface-edge);border-radius:4px 10px 4px 10px;background:var(--garage-surface-card);padding:7px 9px}
/* Three tracks so the long status only narrows the bar, and the short count only narrows the title. */
.period-title{grid-column:1/3;font-size:12px;line-height:1.3;overflow-wrap:anywhere}
.period-count,.period-status,.period-reward{color:#abbfd5;font-size:11px;font-variant-numeric:tabular-nums}
.period-count,.period-status{justify-self:end;white-space:nowrap}
.period-count{grid-column:3}
.garage-period-card progress{grid-column:1}
.period-status{grid-column:2/4}
.period-reward,.period-claim{grid-column:1/-1;min-width:0}
.period-reward{display:flex;flex-wrap:wrap;gap:2px 8px}
.mission-reward { display: flex; flex-wrap: wrap; gap: 2px 8px; color: #abbfd5; font-size: 11px; font-variant-numeric: tabular-nums; }
.mission-reward .period-chip :deep(.collectible-icon) { inline-size: 16px; block-size: 16px; flex-basis: 16px; }
.period-chip{display:inline-flex;align-items:center;gap:3px}
/* Chips and the claimed check keep the 16 px art size so period cards stay compact. */
.period-chip :deep(.collectible-icon),.period-status :deep(.collectible-icon){inline-size:16px;block-size:16px;flex-basis:16px}
.period-claim{flex-direction:row;justify-content:center;gap:6px;padding:4px 8px;font-size:12px;line-height:1.25;text-align:left}
.period-claim > span:last-child{min-width:0;overflow-wrap:anywhere}
/* The 72px claim art would fill a 150px card; same downsizing as the wallet strip. */
.period-claim :deep(.wave3-demo-art){width:32px;min-width:32px;height:32px;padding:0}
.period-claim :deep(.artwork-img){width:32px!important;height:32px!important}
.garage-period-card[data-mission-state="claimable"]{border-color:var(--garage-action);box-shadow:0 0 10px #ff824840}
.garage-period-card[data-mission-state="claimable"] .period-status{color:#ffd76a}
.garage-period-card[data-mission-state="claimed"] .period-status{color:#a6f5d8}

/* Independent object-specific motion: telemetry orbit and trophy illumination. */
.garage-mission-card,.garage-trophy-card{position:relative;isolation:isolate}
.garage-mission-card::before{content:'';position:absolute;pointer-events:none;left:13px;top:50%;
 width:84px;height:84px;border:2px dashed #70f1ff77;border-radius:50%;
 transform:translateY(-50%);animation:mission-drive 8s linear infinite}
.garage-mission-card[data-mission-id="mission-drift"]::before{border-color:#ee82ff99;animation-direction:reverse}
.garage-mission-card[data-mission-id="mission-combo"]::before{border-color:#ffcb6999;animation-duration:4s}
.garage-mission-card :deep(.artwork-img){position:relative;z-index:1;animation:mission-float 3.8s ease-in-out infinite}
.garage-mission-card[data-mission-state="claimed"] :deep(.artwork-img){animation:mission-claim-burst .75s ease-out 1 both}
.garage-trophy-card::before{content:'';position:absolute;left:50%;top:40px;width:80px;height:80px;
 border-radius:50%;transform:translate(-50%,-50%);pointer-events:none;
 background:radial-gradient(circle,#f9eeb15e,transparent 70%);animation:trophy-awaken 4.5s ease-in-out infinite}
.garage-trophy-card[data-trophy-id="trophy-platinum"]::before{background:radial-gradient(circle,#80fcff75,transparent 70%)}
.garage-trophy-card :deep(.artwork-img){position:relative;z-index:1;animation:trophy-rise 4.5s ease-in-out infinite}
@keyframes mission-drive{to{transform:translateY(-50%) rotate(360deg)}}
@keyframes mission-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes mission-claim-burst{0%{filter:brightness(1);transform:scale(.85)}
35%{filter:brightness(1.9);transform:scale(1.2)}70%{transform:scale(.96)}
100%{transform:scale(1);filter:brightness(1)}}
@keyframes trophy-awaken{0%,100%{opacity:.4;filter:brightness(1)}50%{opacity:1;filter:brightness(1.9)}}
@keyframes trophy-rise{0%,100%{transform:translateY(1px)}50%{transform:translateY(-5px)}}
:global(body[data-vfx-enabled="false"] .garage-mission-board .garage-mission-card::before),
:global(body[data-vfx-enabled="false"] .garage-mission-board .garage-trophy-card::before){display:none}
@media (prefers-reduced-motion:reduce){.garage-mission-card::before,.garage-trophy-card::before,
.garage-mission-card :deep(.artwork-img),.garage-trophy-card :deep(.artwork-img){animation:none!important}}

/* Shape-specific Wave 3 racing effects; original silhouettes are never redrawn. */
.garage-mission-card[data-mission-id="mission-race"] :deep(.artwork-img){
 animation:mission-flag-wave 3.3s ease-in-out infinite}
.garage-mission-card[data-mission-id="mission-time"] :deep(.artwork-img){
 animation:mission-time-tick 4s steps(12,end) infinite}
.garage-mission-card[data-mission-id="mission-drift"] :deep(.artwork-img){
 animation:mission-drift-pulse 3.8s cubic-bezier(.3,.1,.5,1) infinite}
.garage-mission-card[data-mission-id="mission-combo"] :deep(.artwork-img){
 animation:mission-combo-boost 2.7s ease-out infinite}
@keyframes mission-flag-wave{0%,100%{transform:skewY(0deg) translateY(0)}
 25%{transform:skewY(-2deg) translateY(-3px)}75%{transform:skewY(2deg) translateY(-1px)}}
@keyframes mission-time-tick{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(4deg)}}
@keyframes mission-drift-pulse{0%,100%{transform:rotate(-6deg) scale(1)}
 52%{transform:rotate(6deg) scale(1.08)}}
@keyframes mission-combo-boost{0%,100%{transform:translateX(0) scale(1);filter:brightness(1)}
 45%{transform:translateX(5px) scale(1.1);filter:brightness(1.5)}}
.garage-trophy-card[data-trophy-id="trophy-bronze"] :deep(.artwork-img){animation-duration:5.1s}
.garage-trophy-card[data-trophy-id="trophy-silver"] :deep(.artwork-img){animation-duration:4.4s}
.garage-trophy-card[data-trophy-id="trophy-gold"] :deep(.artwork-img){animation-duration:3.8s}
.garage-trophy-card[data-trophy-id="trophy-platinum"] :deep(.artwork-img){animation-duration:3.1s}
:global(body[data-vfx-enabled="false"] .garage-mission-board .garage-mission-card .artwork-img),
:global(body[data-vfx-enabled="false"] .garage-mission-board .garage-trophy-card .artwork-img){animation:none!important}

</style>
<style src="./garage-design-tokens.css"></style>
