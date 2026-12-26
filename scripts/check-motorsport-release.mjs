// Release only: provisional development checks are not release acceptance.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const folder = new URL('../docs/designs/motorsport-ui-overhaul/', import.meta.url);
const checkboxes = text => [...text.matchAll(/^- \[([ xX])\]\s+(.+)$/gm)];
export function releaseRecheckProblems(todo, register, version = '') {
  const problems = [];
  for (const [name, text] of [['TODO.md', todo], ['release-recheck.md', register]]) {
    const allowsStage18Deferral = name === 'TODO.md' && ['0.35.0', '0.35.1', '0.36.0'].includes(version.replace(/^v/, ''));
    const items = checkboxes(text);
    if (!items.length) problems.push(`${name}: missing checklist entries`);
    for (const [, state, item] of items) {
      const deferred = allowsStage18Deferral && item.endsWith('<!-- Stage 18 deferred from v0.35.0 -->');
      if ((state === ' ' && !deferred) || item.startsWith('**PROVISIONAL — RELEASE RECHECK')) {
        problems.push(`${name}: ${item.slice(0, 160)}`);
      }
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const problems = releaseRecheckProblems(readFileSync(new URL('TODO.md', folder), 'utf8'),
      readFileSync(new URL('release-recheck.md', folder), 'utf8'), process.argv[2]);
    if (problems.length) {
      console.error('Motorsport release checks still open:\n' + problems.join('\n'));
      process.exitCode = 1;
    } else console.log('Motorsport release checks complete');
  } catch (error) {
    console.error('Cannot read Motorsport release checklist:', error.message);
    process.exitCode = 1;
  }
}
