import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/touch-sprint-buttons.css', import.meta.url), 'utf8');
const hex = value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
const luminance = rgb => {
  const [r, g, b] = rgb.map(c => { const v = c / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b;
};
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + .05) / (lo + .05); };

// Top-level comma split: "a, color-mix(b, c) 5%" -> ["a", "color-mix(b, c) 5%"].
function split(list) {
  const parts = [''];
  let depth = 0;
  for (const char of list) {
    depth += char === '(' ? 1 : char === ')' ? -1 : 0;
    if (char === ',' && depth === 0) parts.push(''); else parts[parts.length - 1] += char;
  }
  return parts.map(part => part.trim());
}
// State colours come from the :root NITRO / BOOST / FLY tokens in style.css.
const tokens = Object.fromEntries([...readFileSync(new URL('../src/style.css', import.meta.url), 'utf8')
  .matchAll(/(--(?:nitro|boost|fly)(?:-[a-z]+)?): (#[0-9a-f]{6});/g)].map(m => [m[1], hex(m[2])]));
// Resolve a colour: a literal, white/black, var(--token) or an srgb color-mix of those (gradient stop positions dropped).
function resolve(value, vars) {
  const expr = value.replace(/ \d+%$/, '');
  if (/^#[0-9a-f]{6}$/.test(expr)) return hex(expr);
  if (expr === 'white' || expr === 'black') return [0, 0, 0].map(() => expr === 'white' ? 255 : 0);
  const ref = expr.match(/^var\((--[a-z-]+)\)$/);
  if (ref) { assert.ok(vars[ref[1]], `unknown ${ref[1]}`); return vars[ref[1]]; }
  const mix = expr.match(/^color-mix\(in srgb, (.*)\)$/);
  assert.ok(mix, `unrecognised colour: ${value}`);
  const [from, to] = split(mix[1]), [, other, share] = to.match(/^(.*) (\d+)%$/), t = Number(share) / 100;
  const a = resolve(from, vars), b = resolve(other, vars);
  return a.map((c, i) => c * (1 - t) + b[i] * t);
}

test('every point of the bezel rim stands out from every button face and the dark road behind it', () => {
  const rule = css.match(/> button::before \{[^}]*background: linear-gradient\(148deg, (.*)\);/);
  assert.ok(rule, 'rim gradient not found');
  const stops = split(rule[1]);
  // Each state block's rim against the face it borders (the shaded side meets --face-bottom) and the darkest road the cluster sits on.
  const blocks = [...css.matchAll(/\{([^{}]*--rim: [^;]+;[^{}]*)\}/g)].map(m => m[1]);
  assert.ok(blocks.length >= 10, 'state colours not found');
  const weak = [];
  for (const block of blocks) {
    const rim = block.match(/--rim: ([^;]+);/)[1];
    const vars = { ...tokens, '--rim': resolve(rim, tokens) };
    const faces = [...block.matchAll(/--face-bottom: ([^;]+);/g)].map(m => m[1]);
    for (const stop of stops) for (const face of [...faces, '#0b1520']) {
      const ratio = contrast(resolve(stop, vars), resolve(face, tokens));
      // A fixed #162035 stop made the lower-right edges vanish on every button and DPR (ratio ~1.1).
      if (ratio < 1.6) weak.push(`${rim} ${stop} vs ${face}: ${ratio.toFixed(2)}`);
    }
  }
  assert.deepEqual(weak, []);
});

// NITRO sat flameless while charging (most of a race) while BOOST burned small embers: the two looked like different
// systems. Both now burn one idle flame whenever they are not pressed; only colours and each button's size differ.
test('NITRO and BOOST burn one shared idle flame while not pressed, sized per button', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ selector: m[1].trim(), body: m[2] }));
  const value = (body, name) => body.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();

  const idle = rules.filter(rule => /--flame-rest:\s*var\(--flame-idle\)/.test(rule.body));
  assert.equal(idle.length, 1, 'one idle rule serves both buttons');
  for (const state of ['nitro-state="charging"', 'nitro-state="ready"', 'boost-state="charging"', 'boost-state="ready"']) {
    assert.ok(idle[0].selector.includes(`[data-${state}]`), `idle flame covers ${state}`);
  }
  assert.match(idle[0].selector, /:not\(\.is-held\)$/, 'a pressed button (BOOST held on an empty tank) shows no idle flame');
  assert.equal(value(idle[0].body, '--flame-alpha'), 'var(--flame-idle-alpha)');

  // Size and strength live on each button; no state rule sets its own.
  const sized = { '#touch-controls .touch-nitro': ['.55', '.92'], '#touch-controls .touch-boost': ['.3', '.8'] };
  for (const [selector, [rest, alpha]] of Object.entries(sized)) {
    const base = rules.filter(rule => rule.selector === selector).map(rule => rule.body).join('');
    assert.deepEqual([value(base, '--flame-idle'), value(base, '--flame-idle-alpha')], [rest, alpha], selector);
  }
  const literal = rules.filter(rule => /--flame-rest:\s*[\d.]/.test(rule.body)).map(rule => rule.selector);
  assert.deepEqual(literal, ['#touch-controls :is([data-nitro-state="active"], [data-boost-state="active"])']);

  // One switch starts the flipbook: no second list of states for the animation.
  const effect = rules.find(rule => rule.selector === '#touch-controls .sprint-ready-effect::before');
  assert.match(value(effect.body, 'animation'), /^var\(--flame-burn, none\) /);
  assert.equal(rules.filter(rule => /animation:\s*sprint-flame/.test(rule.body)).length, 0);
  for (const rule of [idle[0], rules.find(r => r.selector === literal[0])]) assert.equal(value(rule.body, '--flame-burn'), 'sprint-flame');
});

// The charge fill used to end in a bright 1.5px edge. At low charge that edge ran through the NITRO label like a strikethrough.
test('the charging fill rises behind the NITRO label without a bright edge', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const fill = plain.match(/\.touch-nitro\[data-nitro-state="charging"\]::after\s*\{([^{}]*)\}/)?.[1] ?? '';
  assert.match(fill, /--level:\s*calc\(var\(--charge, 0\) \* 100%\)/);
  assert.doesNotMatch(fill, /var\(--nitro\) (?:calc\()?var\(--level\)/, 'no solid NITRO stop at the fill level');
});
