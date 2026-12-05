/**
 * Adaption-trained game master.
 *
 * AutoScientist run fc89348c-ae11-4c96-a956-4b1eedcbf9ea fine-tunes Qwen/Qwen3.5-4B (LoRA) on the Adaption-invented
 * dataset `rpg_gm_decision_engine`. Adaption's docs document downloading the checkpoint but not hosting it, so the
 * adapter is merged into the base model and served locally (mlx_lm.server, OpenAI-compatible) — see docs/adaption-model.md.
 *
 * The prompt mirrors the training format exactly: {"world_state": {...}, "player_action": "..."}.
 * Enabled only when ADAPTION_LOCAL_URL is set. Never presented as active unless it actually answered.
 */
import { checkReq, isLocationAccessible, isLocationKnown } from '../engine/engine';
import type { Cond, Req } from '../scenarios/types';
import type { GMInput, GMProvider } from './types';

const URL_ = process.env.ADAPTION_LOCAL_URL; // e.g. http://127.0.0.1:8080/v1
const MODEL = process.env.ADAPTION_LOCAL_MODEL || 'unwritten-gm-qwen3.5-4b';

function reqText(r: Req | Cond | undefined): string[] {
  if (!r) return [];
  const c = r as any;
  if (c.item) return [`has item ${c.item}`];
  if (c.clue) return [`discovered ${c.clue}`];
  if (c.fact) return [`knows ${c.fact}`];
  if (c.flag) return [c.flag];
  if (c.notFlag) return [`not ${c.notFlag}`];
  if (c.location) return [`at ${c.location}`];
  if (c.trust) return [`${c.trust.char} trust >= ${c.trust.gte}`];
  const all = (c.all ?? []).flatMap(reqText);
  const any = (c.any ?? []).map((x: any) => reqText(x).join(' and '));
  return [...all, ...(any.length ? [`one of: ${any.join(' | ')}`] : [])];
}

/** Build the prompt in the same shape the model was trained on. */
export function buildTrainedPrompt({ scenario: sc, state: s, action }: GMInput): string {
  const world_state = {
    premise: `Mystery. ${sc.setting} ${sc.premise} Objective: ${sc.objective}`,
    established_facts: [...sc.worldRules, ...s.revealedFacts.map((id) => sc.facts.find((f) => f.id === id)?.text ?? id)],
    hidden_facts: sc.facts.filter((f) => !s.revealedFacts.includes(f.id)).map((f) => `${f.id}: ${f.text}`).concat(sc.hiddenTruth),
    locations: Object.fromEntries(
      sc.locations.filter((l) => isLocationKnown(sc, s, l.id)).map((l) => [l.id, { accessibility: isLocationAccessible(sc, s, l.id) ? 'open' : 'locked', description: l.description }]),
    ),
    characters: Object.fromEntries(sc.characters.map((c) => [c.id, { motivation: c.motivation, knowledge: [...c.knowledge, ...c.secrets], trust: s.trust[c.id] }])),
    inventory: s.inventory,
    discovered_clues: s.discoveredClues,
    undiscovered_clues: sc.clues
      .filter((c) => !s.discoveredClues.includes(c.id))
      .map((c) => ({ id: c.id, prerequisites: [`at one of ${c.locations.join('/')}`, ...reqText(c.requires)], description: `${c.name}: ${c.trigger}`, prerequisites_met: checkReq(c.requires, s) })),
    previous_actions: s.history.map((h) => h.action),
    current_location: s.location,
    turn: s.turn + 1,
    remaining_turns: s.maxTurns - s.turn - 1,
  };
  return JSON.stringify({ world_state, player_action: action.text }, null, 2);
}

/** Pull the decision JSON out of a raw completion (strips <think> blocks / fences) and map training-set conventions. */
export function parseTrainedOutput(text: string): any {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('No JSON object in model output');
  const j = JSON.parse(cleaned.slice(start, end + 1));
  if (j.ending_candidate === 'failure') j.ending_candidate = 'last_guest';
  if (j.state_delta && !j.state_delta.relationship_changes) j.state_delta.relationship_changes = {};
  if (j.visual?.generation_prompt) j.visual.generation_prompt = String(j.visual.generation_prompt).slice(0, 400);
  if (j.narrative?.description) j.narrative.description = String(j.narrative.description).slice(0, 900);
  if (j.narrative?.title) j.narrative.title = String(j.narrative.title).slice(0, 80);
  if (j.action_assessment?.reason) j.action_assessment.reason = String(j.action_assessment.reason).slice(0, 400);
  if (Array.isArray(j.next_actions)) j.next_actions = j.next_actions.slice(0, 4);
  return j;
}

export const adaptionProvider: GMProvider = {
  id: 'adaption',
  label: `Adaption fine-tune (Qwen3.5-4B LoRA${URL_ ? ', local' : ', not configured'})`,
  available: () => Boolean(URL_),
  async decide(input, signal) {
    if (!URL_) throw new Error('Adaption provider not configured');
    const res = await fetch(`${URL_.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: buildTrainedPrompt(input) }],
        max_tokens: 1200,
        temperature: 0.2,
      }),
    });
    if (!res.ok) throw new Error(`Local model HTTP ${res.status}`);
    const body: any = await res.json();
    return parseTrainedOutput(body.choices?.[0]?.message?.content ?? '');
  },
};
