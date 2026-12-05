/**
 * Adaption-trained game-master provider.
 *
 * Adaption's docs describe a Responses-style inference API (`client.responses.create({ model, input })`,
 * text in `output_text`), with `model: "stack:<slug>"` for deployed stacks. The base URL for serving an
 * AutoScientist checkpoint is NOT documented in the pages we read, so this adapter stays disabled until
 * ADAPTION_BASE_URL, ADAPTION_API_KEY and ADAPTION_MODEL are set and verified against a real endpoint.
 * It is never presented as active unless it actually answered a request.
 */
import { GM_SYSTEM, buildUserPrompt, normalizeModelOutput } from './prompt';
import type { GMProvider } from './types';

const BASE = process.env.ADAPTION_BASE_URL;
const KEY = process.env.ADAPTION_API_KEY;
const MODEL = process.env.ADAPTION_MODEL;

export const adaptionProvider: GMProvider = {
  id: 'adaption',
  label: `Adaption fine-tune (${MODEL ?? 'not configured'})`,
  available: () => Boolean(BASE && KEY && MODEL),
  async decide(input, signal) {
    if (!BASE || !KEY || !MODEL) throw new Error('Adaption provider not configured');
    const res = await fetch(`${BASE.replace(/\/$/, '')}/responses`, {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ model: MODEL, instructions: GM_SYSTEM, input: buildUserPrompt(input) }),
    });
    if (!res.ok) throw new Error(`Adaption HTTP ${res.status}`);
    const body: any = await res.json();
    const text: string = body.output_text ?? body.output?.flatMap((o: any) => o.content ?? []).map((c: any) => c.text ?? '').join('') ?? '';
    const json = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    return normalizeModelOutput(JSON.parse(json));
  },
};
