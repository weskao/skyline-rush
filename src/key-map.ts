// Remappable actions use KeyboardEvent.code values.
// Persisted under its own key so control-settings stays v1.
export const KEYMAP_KEY = 'skyline-rush-keymap';
export const DEFAULT_KEY_MAP = {
  throttle: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  fly: ['Space'], boost: ['ShiftLeft', 'ShiftRight'], nitro: ['KeyE', 'KeyX'],
  roof: ['KeyO'],
};
export type KeyAction = keyof typeof DEFAULT_KEY_MAP;
export type DriveAction = Exclude<KeyAction, 'roof'>;
export type KeyMap = Record<KeyAction, string[]>;
export const KEYMAP_ACTIONS = Object.keys(DEFAULT_KEY_MAP) as KeyAction[];
interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void }
interface RebindResult { map: KeyMap; swapped: KeyAction | null; error?: 'unknown-action' | 'invalid' | 'reserved' }

// Fixed one-shot actions cannot be rebound, so shortcuts never conflict with driving.
export const ACTION_KEYS = { Escape: 'pause', KeyP: 'pause', Backspace: 'restart', KeyC: 'camera', KeyR: 'reset', KeyM: 'sound', F2: 'assist', KeyV: 'airflow', KeyQ: 'item', Enter: 'start' };
const copyKeyMap = (map: KeyMap): KeyMap =>
  Object.fromEntries(Object.entries(map).map(([action, codes]) => [action, [...codes]])) as KeyMap;

export const resetKeyMap = (): KeyMap => copyKeyMap(DEFAULT_KEY_MAP);

export function rebind(map: KeyMap, action: string, key: unknown): RebindResult {
  if (!Object.hasOwn(map, action)) return { map, swapped: null, error: 'unknown-action' };
  if (typeof key !== 'string' || !key) return { map, swapped: null, error: 'invalid' };
  if (Object.hasOwn(ACTION_KEYS, key)) return { map, swapped: null, error: 'reserved' };
  const name = action as KeyAction;
  if (map[name].length === 1 && map[name][0] === key) return { map, swapped: null };
  const next = copyKeyMap(map);
  const other = KEYMAP_ACTIONS.find(otherAction =>
    otherAction !== name && next[otherAction].includes(key));
  const previous = next[name].filter(code => code !== key);
  next[name] = [key];
  if (other) next[other] = [...previous, ...next[other].filter(code => code !== key)];
  return { map: next, swapped: other ?? null };
}

export function validateKeyMap(value: unknown): KeyMap {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return resetKeyMap();
  const stored = value as Record<string, unknown>;
  // R was bindable before vehicle recovery. Keep every other saved binding.
  const seen = new Set<string>();
  const migrated: Partial<KeyMap> = {};
  const unbound: KeyAction[] = [];

  for (const action of KEYMAP_ACTIONS) {
    if (action === 'roof' && !Object.hasOwn(stored, action)) continue;
    const codes = stored[action];
    if (!Array.isArray(codes) || !codes.length) return resetKeyMap();
    const kept = codes.filter(code => code !== 'KeyR');
    migrated[action] = kept;
    if (!kept.length) unbound.push(action);
    for (const code of kept) {
      if (typeof code !== 'string' || !code || Object.hasOwn(ACTION_KEYS, code) || seen.has(code)) return resetKeyMap();
      seen.add(code);
    }
  }
  for (const action of unbound) {
    const fallback = DEFAULT_KEY_MAP[action].find(code => !seen.has(code));
    if (!fallback) return resetKeyMap();
    seen.add(fallback);
    migrated[action] = [fallback];
  }
  if (!migrated.roof) {
    const [preferred] = DEFAULT_KEY_MAP.roof;
    // An older save can already use O. Pick a free letter without moving its bindings.
    const key = seen.has(preferred)
      ? Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', letter => `Key${letter}`)
        .find(code => !seen.has(code) && !Object.hasOwn(ACTION_KEYS, code))
      : preferred;
    if (!key) return resetKeyMap();
    migrated.roof = [key];
  }
  return migrated as KeyMap;
}

export function loadKeyMap(storage?: StorageLike): KeyMap {
  try { return validateKeyMap(JSON.parse((storage ?? globalThis.localStorage).getItem(KEYMAP_KEY) ?? 'null')); }
  catch { return resetKeyMap(); }
}

export function saveKeyMap(map: KeyMap, storage?: StorageLike): void {
  try { (storage ?? globalThis.localStorage).setItem(KEYMAP_KEY, JSON.stringify(map)); }
  catch { /* Remapping remains usable in memory. */ }
}
