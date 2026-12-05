import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PlayerActionSchema } from '../src/game/schemas';
import type { GameState } from '../src/game/types';
import { createGame, toPublicView } from './engine/engine';
import { PROVIDERS, resolveProvider, runTurn, type ProviderChoice } from './game-master';
import { theLastGuest } from './scenarios/the-last-guest';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, '..');
const DATA = path.join(ROOT, 'data');
const STORE = path.join(DATA, 'sessions.json');
const PORT = Number(process.env.API_PORT || 8787);
const scenario = theLastGuest;

/* --- Session store: in memory, persisted to disk so a server restart doesn't lose games. --- */
const sessions = new Map<string, GameState>();
const inFlight = new Set<string>();
try {
  const raw = JSON.parse(fs.readFileSync(STORE, 'utf8')) as GameState[];
  for (const s of raw) sessions.set(s.sessionId, s);
} catch {
  /* first run */
}
let saveTimer: NodeJS.Timeout | null = null;
function persist() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    fs.mkdirSync(DATA, { recursive: true });
    const recent = [...sessions.values()].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 500);
    fs.writeFileSync(STORE, JSON.stringify(recent));
  }, 300);
}

const app = express();
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    scenario: scenario.id,
    providers: Object.values(PROVIDERS).map((p) => ({ id: p.id, label: p.label, available: p.available() })),
    default: resolveProvider('auto').label,
  });
});

app.post('/api/session', (_req, res) => {
  const id = randomUUID();
  const state = createGame(scenario, id);
  sessions.set(id, state);
  persist();
  res.json({ view: toPublicView(scenario, state) });
});

app.get('/api/session/:id', (req, res) => {
  const s = sessions.get(req.params.id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  res.json({ view: toPublicView(scenario, s) });
});

app.post('/api/session/:id/turn', async (req, res) => {
  const id = req.params.id;
  const s = sessions.get(id);
  if (!s) return res.status(404).json({ error: 'Session not found' });
  if (s.status !== 'playing') return res.status(409).json({ error: 'Game has ended', view: toPublicView(scenario, s) });
  const parsed = PlayerActionSchema.safeParse(req.body?.action);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid action' });
  if (typeof req.body?.version === 'number' && req.body.version !== s.version) {
    return res.status(409).json({ error: 'Stale turn (already processed)', view: toPublicView(scenario, s) });
  }
  if (inFlight.has(id)) return res.status(429).json({ error: 'A turn is already being resolved' });
  inFlight.add(id);
  try {
    const choice = (['auto', 'adaption', 'llm', 'fallback'].includes(req.body?.provider) ? req.body.provider : 'auto') as ProviderChoice;
    const { result, debug } = await runTurn(scenario, s, parsed.data, choice, { simulateFailure: !!req.body?.simulateFailure });
    sessions.set(id, result.state);
    persist();
    console.log(`[turn] ${id.slice(0, 8)} t${result.state.turn} "${parsed.data.text.slice(0, 60)}" via ${debug.provider} ${debug.latencyMs}ms issues=${debug.validation.issues.length}`);
    res.json({ view: toPublicView(scenario, result.state), debug });
  } catch (e: any) {
    console.error('[turn] failed', e);
    res.status(500).json({ error: 'Turn failed', detail: e?.message });
  } finally {
    inFlight.delete(id);
  }
});

// Production: serve the built client.
const dist = path.join(ROOT, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`Unwritten server on http://localhost:${PORT} — game master: ${resolveProvider('auto').label}`);
});
