/**
 * Standard LLM provider: Claude via the Anthropic API (ANTHROPIC_API_KEY) or Google Vertex AI
 * (ANTHROPIC_VERTEX_PROJECT_ID + Google ADC). Keys never leave the server.
 */
import Anthropic from '@anthropic-ai/sdk';
import { AnthropicVertex } from '@anthropic-ai/vertex-sdk';
import { GM_JSON_SCHEMA, GM_SYSTEM, buildUserPrompt, normalizeModelOutput } from './prompt';
import type { GMProvider } from './types';

const MODEL = process.env.UNWRITTEN_MODEL || 'claude-opus-5-5';
const EFFORT = (process.env.UNWRITTEN_EFFORT || 'low') as 'low' | 'medium' | 'high';

type Client = Anthropic | AnthropicVertex;
let client: Client | null = null;
let mode: 'anthropic' | 'vertex' | null = null;

function getClient(): Client | null {
  if (client) return client;
  if (process.env.UNWRITTEN_DISABLE_LLM === '1') return null;
  if (process.env.ANTHROPIC_API_KEY) {
    client = new Anthropic({ maxRetries: 1 });
    mode = 'anthropic';
  } else if (process.env.ANTHROPIC_VERTEX_PROJECT_ID) {
    client = new AnthropicVertex({
      projectId: process.env.ANTHROPIC_VERTEX_PROJECT_ID,
      region: process.env.UNWRITTEN_VERTEX_REGION || 'global',
      maxRetries: 1,
    });
    mode = 'vertex';
  }
  return client;
}

export const llmProvider: GMProvider = {
  id: 'llm',
  get label() {
    getClient();
    return `Claude (${MODEL}${mode === 'vertex' ? ' via Vertex AI' : ''})`;
  },
  available: () => getClient() !== null,
  async decide(input, signal) {
    const c = getClient();
    if (!c) throw new Error('No LLM credentials configured');
    const res = await (c as Anthropic).messages.create(
      {
        model: MODEL,
        max_tokens: 4000,
        system: [{ type: 'text', text: GM_SYSTEM, cache_control: { type: 'ephemeral' } }],
        output_config: { effort: EFFORT, format: { type: 'json_schema', schema: GM_JSON_SCHEMA as any } },
        messages: [{ role: 'user', content: buildUserPrompt(input) }],
      } as any,
      { signal, timeout: 30_000 },
    );
    if (res.stop_reason === 'refusal') throw new Error('Model refused');
    const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
    const json = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    return normalizeModelOutput(JSON.parse(json));
  },
};
