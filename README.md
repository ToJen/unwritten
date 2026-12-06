# UNWRITTEN — *The Last Guest*

**Every choice creates a new reality.**

### Demo video

[![Watch the demo: a full playthrough of The Last Guest](docs/demo/poster.png)](https://youtu.be/KiQLH8EEtdE)

**[Watch the demo on YouTube](https://youtu.be/KiQLH8EEtdE)**: a real, unedited playthrough with the live Claude game master. It shows a typed free-form move finding evidence, an impossible move being refused, the casebook, trust changes, finding Nora, and the *Partial Truth* ending, with the game's own sound and narration.

| | |
|---|---|
| ![Gameplay: evidence found](docs/screenshots/2-gameplay-evidence.jpg) | ![Title screen](docs/screenshots/1-title.jpg) |
| ![Casebook](docs/screenshots/4-casebook.jpg) | ![Ending: Truth Revealed](docs/screenshots/5-ending-truth.jpg) |

Unwritten is a cinematic, turn-based mystery in which an AI game master adjudicates whatever the player tries — including
actions no developer wrote a branch for — while a deterministic game engine keeps the world consistent. You have five turns
to find out what happened to your friend Nora at the storm-bound Vesper Hotel, before the evidence leaves at dawn.

It is a game, not a chatbot: objectives, locked doors, character trust, clues that unlock other clues, a timed consequence
(alert the courier and he goes for the ledger), multiple endings and real failure.

## Run it

```bash
npm install
cp .env.example .env      # add ANTHROPIC_API_KEY for the live game master (optional)
npm run dev               # API on :8787, web on http://localhost:5180
```

- `npm test` — engine/validation tests (vitest)
- `npm run build && npm start` — production build served by the API server on :8787
- Add `?inspector` to the URL (or press `` ` `` / the terminal icon) for the game-master inspector.

Without an API key the game is fully playable on the deterministic fallback game master (clearly labelled as such).

## Architecture

```
src/                     React + TypeScript + Tailwind client (no hidden story data)
  screens/               Title, Game, Ending — Direction B "Graphic Novel Thriller" (Magic Patterns frames)
  components/            Casebook drawer, Inspector, Grain, Wordmark, WritingLoader
  hooks/useGame.ts       session lifecycle, duplicate-submit guard, localStorage resume
  game/schemas.ts        Zod contract for game-master decisions (shared)
server/
  index.ts               Express API; sessions persisted to data/sessions.json
  game-master.ts         provider selection, timeout, schema validation, 1 corrective retry, fallback
  engine/engine.ts       authoritative rules: validates & applies every proposed state change
  scenarios/             The Last Guest — hidden truth lives here, server-side only
  providers/llm.ts       Claude (Anthropic API or Vertex AI), structured JSON output
  providers/adaption.ts  Adaption-trained Qwen3.5-4B, served locally (MLX); prompt in the exact training format
  providers/fallback.ts  deterministic rules-based game master
training/                dataset prompt, seed examples, held-out eval, eval runner, results
public/assets/           Weave-generated imagery (see docs/sponsor-usage.md)
design/                  raw Magic Patterns export, kept for provenance
```

**The model never mutates state.** It proposes a structured decision (`action_assessment`, `decision_type`, `narrative`,
`state_delta`, `next_actions`, `visual`, `ending_candidate`). The engine then checks every part: locations exist, are known
and unlocked; clues are discoverable *here* and their prerequisites are met; items have a legitimate source; facts are only
revealed when their requirement holds; trust deltas are clamped to ±20; invalid actions grant nothing but still cost a turn;
endings are computed from conditions, never taken from the model. Serious rejections trigger one corrective retry with the
engine's feedback; failures, timeouts or bad JSON fall back to the deterministic provider.

### Providers

| Provider | Status |
|---|---|
| `llm` — Claude `claude-opus-5-5` (effort `low`) via `ANTHROPIC_API_KEY` or Vertex | Working; default when configured |
| `adaption` — Adaption fine-tune of Qwen3.5-4B (LoRA), served locally | Working, opt-in via `ADAPTION_LOCAL_URL` ([docs/adaption-model.md](docs/adaption-model.md)) |
| `fallback` — deterministic rules | Always available; recognises a fixed set of intents |

### Environment

See `.env.example`. Keys are only read by the server; nothing is exposed to the browser bundle.

## Evaluation (measured)

Held-out set: `training/evaluation.jsonl` (24 cases, not used for training). Run with
`npx tsx --env-file-if-exists=.env training/run-eval.ts <provider>`.

| Provider | Schema-valid | Expectations passed | Proposals needing no engine correction | Median latency |
|---|---|---|---|---|
| Claude `claude-opus-5-5`, prompted | 24/24 | 24/24 | 22/24 | 5.5 s (p90 6.7 s) |
| **Adaption fine-tune**, Qwen3.5-4B LoRA, local 4-bit | 24/24 | 20/24 | 19/24 | 15.6 s (M1 Pro) |
| Qwen3.5-4B untrained base, same prompt | 0/24 | 0/24 | 0/24 | 18.6 s (M1 Pro) |
| Deterministic fallback | 24/24 | 23/24 | 24/24 | <1 ms |

Caveat: the fallback's rules and the eval cases were written by the same person, so its score is not an independent
measure; it shows coverage of the scripted intents, not generalisation. The fine-tune turned a base model that answers in
prose (0/24) into one that always emits a valid game-master decision (24/24) and never broke a rule; its 4 misses were
discoveries it withheld. Details and caveats: [docs/adaption-model.md](docs/adaption-model.md).
The full story of training it (gotchas, mistakes, costs, timings): [docs/adaption-lessons-learned.md](docs/adaption-lessons-learned.md).

## Sound

Procedural Web Audio sound design (no paid APIs, no new dependencies): semantic game events, location ambience,
character voices via local browser speech, and narration pre-rendered locally with Kokoro-82M. See
[docs/audio.md](docs/audio.md). Press `M` to mute.

## Sponsors

See [docs/sponsor-usage.md](docs/sponsor-usage.md) for exactly what each platform produced. In short: **Figma Weave**
generated every image in the game (graphic-novel style, one shared key-art reference); **Magic Patterns** explored three visual
directions and set the comic-panel system the UI is built on;
**Adaption** generated the 1,000-row game-master training dataset and fine-tuned Qwen3.5-4B on it with AutoScientist; the fine-tune runs locally as an offline game master (won the Adaption sponsor prize).

## Known limitations

- One scenario. The engine and the prompt are scenario-agnostic, but only *The Last Guest* is authored.
- The fallback game master recognises keywords, not language; unusual actions get a generic "minutes lost" outcome.
- Sessions live in a local JSON file — fine for a demo, not for multiple servers.
- No runtime image generation: the visual resolver picks from local Weave assets by location, clue and character.
- No opening video: Weave's video models are locked on the free plan; the title screen animates the Weave key art with CSS.
