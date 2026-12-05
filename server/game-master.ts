import { GMDecisionSchema, type GMDecision, type PlayerAction } from '../src/game/schemas';
import type { GameState, TurnDebug } from '../src/game/types';
import { applyDecision, type ApplyResult } from './engine/engine';
import { adaptionProvider } from './providers/adaption';
import { fallbackProvider } from './providers/fallback';
import { llmProvider } from './providers/llm';
import type { GMProvider } from './providers/types';
import type { Scenario } from './scenarios/types';

export const PROVIDERS: Record<string, GMProvider> = { adaption: adaptionProvider, llm: llmProvider, fallback: fallbackProvider };
export type ProviderChoice = 'auto' | 'adaption' | 'llm' | 'fallback';

export function resolveProvider(choice: ProviderChoice): GMProvider {
  if (choice !== 'auto' && PROVIDERS[choice]?.available()) return PROVIDERS[choice];
  if (choice === 'auto' && adaptionProvider.available()) return adaptionProvider;
  if (choice === 'auto' && llmProvider.available()) return llmProvider;
  if (choice !== 'auto' && choice !== 'fallback' && llmProvider.available()) return llmProvider;
  return fallbackProvider;
}

const TIMEOUT_MS = Number(process.env.UNWRITTEN_TIMEOUT_MS || 28000);

async function withTimeout<T>(fn: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    return await Promise.race([
      fn(ctl.signal),
      new Promise<T>((_, rej) => ctl.signal.addEventListener('abort', () => rej(new Error(`Timed out after ${ms}ms`)))),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Issues serious enough to warrant one corrective retry with a model. */
const SERIOUS = /Rejected (unknown|clue|item|premature|move)/;

export async function runTurn(
  sc: Scenario,
  state: GameState,
  action: PlayerAction,
  choice: ProviderChoice,
  opts: { simulateFailure?: boolean } = {},
): Promise<{ result: ApplyResult; debug: TurnDebug }> {
  const started = Date.now();
  const provider = resolveProvider(choice);
  let attempts = 0;
  let fallbackReason: string | undefined;
  let feedback: string[] | undefined;
  let best: { decision: GMDecision; result: ApplyResult; raw: unknown } | null = null;

  if (provider.id !== 'fallback') {
    while (attempts < 2) {
      attempts++;
      try {
        if (opts.simulateFailure) throw new Error('Simulated provider failure (demo)');
        const raw = await withTimeout((signal) => provider.decide({ scenario: sc, state, action, retryFeedback: feedback }, signal), TIMEOUT_MS);
        const parsed = GMDecisionSchema.safeParse(raw);
        if (!parsed.success) {
          feedback = parsed.error.issues.slice(0, 6).map((i) => `Schema: ${i.path.join('.')} ${i.message}`);
          fallbackReason = `Invalid schema: ${feedback.join('; ')}`;
          continue;
        }
        const result = applyDecision(sc, state, parsed.data, { actionText: action.text, actionType: action.type, provider: provider.label });
        best = { decision: parsed.data, result, raw };
        const serious = result.issues.filter((i) => SERIOUS.test(i));
        if (serious.length === 0 || attempts >= 2) break;
        feedback = serious;
      } catch (e: any) {
        fallbackReason = e?.message ?? String(e);
        break; // network / timeout: don't retry, go to fallback
      }
    }
  }

  if (!best) {
    const raw = await fallbackProvider.decide({ scenario: sc, state, action });
    const decision = GMDecisionSchema.parse(raw);
    const result = applyDecision(sc, state, decision, { actionText: action.text, actionType: action.type, provider: fallbackProvider.label });
    best = { decision, result, raw };
    if (provider.id !== 'fallback') fallbackReason = fallbackReason ?? 'Provider failed';
  }

  const usedFallback = provider.id !== 'fallback' && best.result.state.history.at(-1)?.provider === fallbackProvider.label;
  return {
    result: best.result,
    debug: {
      provider: usedFallback ? fallbackProvider.label : provider.label,
      requestedProvider: choice,
      latencyMs: Date.now() - started,
      attempts,
      rawDecision: best.raw,
      validation: { ok: best.result.issues.length === 0, issues: best.result.issues, applied: best.result.applied },
      fallbackReason: usedFallback ? fallbackReason : undefined,
    },
  };
}
