import { modeEligibility, modeRulesParts, ruleConflicts } from './mode-setup.ts';
import { refreshCustomSelects } from './custom-select.ts';
import { t } from './i18n.ts';

export function showRaceRulesSummary(target: HTMLElement, ...details: Parameters<typeof modeRulesParts>): void {
  const parts = modeRulesParts(...details);
  const nodes = parts.flatMap((part, index) => {
    const item = document.createElement('span');
    item.className = 'rule-summary-chip';
    item.textContent = part;
    if (!index) return [item];
    const separator = document.createElement('span');
    separator.className = 'lobby-visually-hidden rule-summary-separator';
    separator.textContent = ' · ';
    return [separator, item];
  });
  target.replaceChildren(...nodes);
}

// The setup row describes the current rules, what results save, and why a control may be unavailable.
export function renderRaceRulesSetup(input: {
  mode: string; config: Parameters<typeof modeRulesParts>[0]; rules: { rivals?: unknown };
  daily: boolean; unlocked: number; cupCount: number;
}): void {
  const { mode, config, rules, daily, unlocked, cupCount } = input;
  showRaceRulesSummary(document.querySelector<HTMLElement>('#mode-rules-summary')!, config, t);
  document.querySelector('#mode-eligibility')!.textContent = t('mode.eligibility.' + modeEligibility(mode, { daily }));
  const conflicts = ruleConflicts(mode, rules, { unlocked, cupCount });
  document.querySelector('#mode-conflicts')!.textContent = conflicts.map(c => t(c.reason, c.params)).join(' · ');
  document.querySelector<HTMLSelectElement>('[data-race-rule="difficulty"]')!.disabled = conflicts.some(c => c.rule === 'difficulty');
  refreshCustomSelects();
}
