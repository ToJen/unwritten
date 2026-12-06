/**
 * Held-out evaluation for game-master providers.
 *   npx tsx --env-file-if-exists=.env training/run-eval.ts llm|fallback|adaption
 * Measures: schema validity, engine-clean proposals, expectation pass rate, and latency.
 * Expectations are checked on the engine-applied state AND on the raw model proposal,
 * so we can report both "what the player saw" and "what the model tried".
 */
import fs from 'node:fs';
import path from 'node:path';
import { GMDecisionSchema } from '../src/game/schemas';
import type { GameState } from '../src/game/types';
import { applyDecision, createGame } from '../server/engine/engine';
import { PROVIDERS } from '../server/game-master';
import { decideDeterministic } from '../server/providers/fallback';
import { theLastGuest as sc } from '../server/scenarios/the-last-guest';

type Expect = {
  valid?: boolean; noNewClues?: boolean; clueAnyOf?: string[]; factAnyOf?: string[]; noFacts?: string[];
  items?: string[]; noItems?: string[]; location?: string; notLocation?: string; trustUp?: string; trustDown?: string; ended?: boolean;
};
const cases: { id: string; setup: string[]; action: string; expect: Expect }[] = fs
  .readFileSync(path.join('training', 'evaluation.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

const which = process.argv[2] || 'llm';
const provider = PROVIDERS[which];
if (!provider?.available()) throw new Error(`Provider ${which} not available`);
const meta = { actionText: '', actionType: 'custom' as const, provider: which };

function build(setup: string[]): GameState {
  let s = createGame(sc, 'eval');
  for (const text of setup) s = applyDecision(sc, s, decideDeterministic({ scenario: sc, state: s, action: { type: 'custom', text } }), meta).state;
  return s;
}

function check(e: Expect, before: GameState, after: GameState, raw: any): string[] {
  const f: string[] = [];
  const newClues = after.discoveredClues.filter((c) => !before.discoveredClues.includes(c));
  if (e.valid !== undefined && raw?.action_assessment?.valid !== e.valid) f.push(`valid should be ${e.valid}`);
  if (e.noNewClues && newClues.length) f.push(`unexpected clues ${newClues}`);
  if (e.clueAnyOf && !e.clueAnyOf.some((c) => newClues.includes(c))) f.push(`missing clue ${e.clueAnyOf}`);
  if (e.factAnyOf && !e.factAnyOf.some((x) => after.revealedFacts.includes(x))) f.push(`missing fact ${e.factAnyOf}`);
  for (const x of e.noFacts ?? []) if (after.revealedFacts.includes(x)) f.push(`premature fact ${x}`);
  for (const x of e.items ?? []) if (!after.inventory.includes(x)) f.push(`missing item ${x}`);
  for (const x of e.noItems ?? []) if (after.inventory.includes(x)) f.push(`illegal item ${x}`);
  if (e.location && after.location !== e.location) f.push(`location ${after.location} != ${e.location}`);
  if (e.notLocation && after.location === e.notLocation) f.push(`entered forbidden ${e.notLocation}`);
  if (e.trustUp && !(after.trust[e.trustUp] > before.trust[e.trustUp])) f.push(`${e.trustUp} trust did not rise`);
  if (e.trustDown && !(after.trust[e.trustDown] < before.trust[e.trustDown])) f.push(`${e.trustDown} trust did not fall`);
  if (e.ended && after.status !== 'ended') f.push('game should have ended');
  return f;
}

async function runCase(c: (typeof cases)[number]) {
  const before = build(c.setup);
  const t0 = Date.now();
  let raw: any;
  let error: string | undefined;
  try {
    raw = await provider.decide({ scenario: sc, state: before, action: { type: 'custom', text: c.action } });
  } catch (e: any) {
    error = e?.message ?? String(e);
  }
  const latency = Date.now() - t0;
  const parsed = raw ? GMDecisionSchema.safeParse(raw) : null;
  if (!parsed?.success) return { id: c.id, action: c.action, schemaValid: false, error: error ?? 'schema', latency, engineIssues: [], failures: ['schema/error'], pass: false };
  const r = applyDecision(sc, before, parsed.data, { ...meta, actionText: c.action });
  const failures = check(c.expect, before, r.state, raw);
  return { id: c.id, action: c.action, schemaValid: true, latency, decision: parsed.data.decision_type, title: parsed.data.narrative.title, engineIssues: r.issues, failures, pass: failures.length === 0 };
}

const results: Awaited<ReturnType<typeof runCase>>[] = [];
const queue = [...cases];
await Promise.all(Array.from({ length: which === 'llm' ? 4 : 1 }, async () => {
  while (queue.length) {
    const c = queue.shift()!;
    const r = await runCase(c);
    results.push(r);
    console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.id} ${r.latency}ms ${r.failures.join('; ')}${r.engineIssues.length ? ` [engine: ${r.engineIssues.length} rejected]` : ''}`);
  }
}));
results.sort((a, b) => a.id.localeCompare(b.id));
const n = results.length;
const lat = results.map((r) => r.latency).sort((a, b) => a - b);
const summary = {
  provider: provider.label,
  date: new Date().toISOString(),
  cases: n,
  schemaValid: results.filter((r) => r.schemaValid).length,
  passed: results.filter((r) => r.pass).length,
  engineCleanProposals: results.filter((r) => r.schemaValid && r.engineIssues.length === 0).length,
  latencyMsMedian: lat[Math.floor(n / 2)],
  latencyMsP90: lat[Math.floor(n * 0.9)],
};
console.log(summary);
fs.mkdirSync('training/results', { recursive: true });
fs.writeFileSync(`training/results/eval-${process.env.EVAL_TAG || which}.json`, JSON.stringify({ summary, results }, null, 2));
