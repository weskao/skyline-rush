import { modeRulesParts } from './mode-setup.ts';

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
