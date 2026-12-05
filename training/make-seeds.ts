/** Builds supervised seed examples (instruction = world state + action, response = validated GM decision) from the deterministic GM. */
import fs from 'node:fs';
import { createGame, applyDecision } from '../server/engine/engine';
import { decideDeterministic } from '../server/providers/fallback';
import { buildUserPrompt } from '../server/providers/prompt';
import { theLastGuest as sc } from '../server/scenarios/the-last-guest';
import { defaultSuggestions } from '../server/engine/engine';

const scripts: string[][] = [
  ['examine the coat', 'go to room 204 and search it', 'search the wardrobe', "show Arthur the sketch, I am Nora's friend", 'go to the archive for ledger 1987-B'],
  ['examine the clock', 'ask Evelyn gently about the coat', 'inspect the guest register', 'follow the bootprints in the corridor', 'ask Arthur to come with me'],
  ['accuse Evelyn of lying', 'grab the briefcase from Marcus', 'go to the archive', 'call the police', 'fly to the roof'],
  ['distract Marcus with a spilled drink', 'open the briefcase', 'ask Marcus why he is really here', 'go to room 204', 'examine the coat'],
  ['examine the coat', 'show Evelyn the key, I am Nora\'s friend', 'inspect the register', 'go to room 204 and search the wardrobe', 'follow the sketch to the service passage'],
];
const out: string[] = [];
for (const script of scripts) {
  let s = createGame(sc, 'seed');
  for (const text of script) {
    if (s.status !== 'playing') break;
    const action = { type: 'custom' as const, text };
    const d = decideDeterministic({ scenario: sc, state: s, action });
    const r = applyDecision(sc, s, d, { actionText: text, actionType: 'custom', provider: 'seed' });
    d.next_actions = defaultSuggestions(sc, r.state).slice(0, 3);
    const response = { ...d, state_delta: { ...d.state_delta, relationship_changes: Object.entries(d.state_delta.relationship_changes).map(([character_id, delta]) => ({ character_id, delta })) } };
    out.push(JSON.stringify({ instruction: buildUserPrompt({ scenario: sc, state: s, action }), response: JSON.stringify(response), meta: { scenario: sc.id, engine_issues: r.issues.length } }));
    s = r.state;
  }
}
fs.writeFileSync('training/seed-examples.jsonl', out.join('\n') + '\n');
console.log(`wrote ${out.length} seed examples`);
