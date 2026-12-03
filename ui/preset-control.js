import { presets } from '../domain/presets.js';
export function putPresets(select) {
  for (const [id, rules] of Object.entries(presets)) select.add(new Option(rules.label, id));
}
