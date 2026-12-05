# Audio & sensory design

Zero paid APIs, zero remote audio at runtime, zero new npm dependencies. Audio never blocks a turn: the next
state renders immediately and cues are scheduled around it. With sound off, every feature still works.

## Architecture (`src/audio/`)
| File | Role |
|---|---|
| `engine.ts` | One shared `AudioContext`, created on the first user gesture. Channels: `ui`, `ambience`, `fx`, `dialogue`, `music` → master gain → limiter (prevents clipping). Shared noise-impulse reverb. Settings (master, dialogue, volume, per-channel levels) persisted in `localStorage` (`unwritten:audio`). Suspends when the tab is hidden or sound is muted. Ducks ambience while a character speaks. |
| `sounds.ts` | Typed `SoundEvent` registry → procedural synthesizers. Re-trigger de-duplication (120 ms). `playMostImportant()` picks one cue when several gameplay events land on the same turn (clue > item > invalid > fact > trust down > trust up > final turn). Tension bed while the game master thinks. |
| `ambience.ts` | Procedural location profiles (rain, room tone, electrical hum, ticking, drips, creaks, footsteps, doors, rare distant thunder, wind) with 2 s crossfades. |
| `voice.ts` | Voice providers: pre-generated local files → browser `SpeechSynthesis` (local voices) → silence. One line at a time; cancelled on every new turn, restart, mute or voices-off. Replay last line. |
| `useGameAudio.ts` | Derives events from **validated server state transitions** (state `version` changes), never from re-renders. |

### Sensory UI
Inspected `shadcn-labs/sensory-ui` (MIT): `components/ui/sensory-ui/config/engine.ts`, `sounds/core/instruments.ts`,
`sounds/core/effects.ts`, `sounds/packs.ts`. Its package is built around shadcn/Next components, so instead of installing
it we adopted its core ideas in ~400 lines: a single lazily created context, synthesizer functions instead of decoded
files, re-trigger de-duplication, a noise-impulse reverb, and its **industrial / organic / crisp / minimal** instrument
presets (filter, Q, waveform, decay, gain, pitch values ported verbatim into `INSTRUMENTS`). Crisp → UI ticks;
industrial → metallic item / opening ring; organic → trust cues and fact accent.

## Event map
| Event | Sound | Synced visual |
|---|---|---|
| GAME_START | sub impact + noise swell + industrial ring | title → scene |
| ACTION_SELECT | crisp tick + small thunk on pointer-down | choice slab compresses |
| ACTION_SUBMIT | tick + low thunk | — |
| TURN_PROCESSING | slow-fading low drone + brown noise (not a loop you can hear repeat) | halftone sweep |
| TURN_COMPLETE | page-flip swish + settle | bone page sweeps across the scene panel |
| CASEBOOK_OPEN / CLOSE / TAB | paper shuffle + book thump / thump / tick | page-open, photos snap onto the board |
| CLUE_DISCOVERED | camera shutter + restrained low impact at +340 ms | EVIDENCE stamp + panel jolt |
| ITEM_ACQUIRED | inharmonic metallic ring (keys) | — |
| FACT_REVEALED | low sawtooth accent through reverb | — |
| TRUST_INCREASED / DECREASED | ascending / descending organic two-note | trust starburst |
| INVALID_ACTION | muted double knock | IMPOSSIBLE stamp |
| FINAL_TURN | two low heartbeats | "last move" |
| ENDING_SUCCESS / PARTIAL / FAILURE | resolved chord / suspended unresolved chord / sub impact then silence | ending splash |

## Ambience profiles
Title: rain + rare thunder · Lobby/Reception: muffled rain, room tone, creaks, rare thunder (the stopped clock is
deliberately silent) · Corridor: hum, footsteps, creaks, a door · Room 204: rain on the window, a ticking travel clock ·
Archive: deep room tone, hum, drips · Service passage: pipes hum, drips · Entrance: full storm + wind · Truth ending:
dawn wind · Failure ending: silence.

## Voices
- **Narrator (pre-generated, Kokoro-82M, run locally):** opening narration and the three ending lines
  (`public/assets/audio/voice/*.mp3`, 440 KB total, fetched on demand). The model weights were already in the local
  Hugging Face cache; the `kokoro` 0.9.4 runtime was installed into a scratch venv only to render these files (voice
  `bm_george`). Kokoro-82M is Apache-2.0.
- **Characters (live, browser SpeechSynthesis, local voices only):** the line in the scene's speech bubble (quoted
  speech extracted from the game master's narrative, no extra model call) and a one-time first-meeting line.
  Casting is by voice name with fallbacks, verified against Chrome on this Mac:
  Evelyn → Moira (rate 0.92), Marcus → Eddy (US) (1.16, slightly higher), Arthur → Grandpa (UK) (0.82, low),
  Nora → Shelley (US), Narrator fallback → Daniel.
- Character lines intentionally do not use Kokoro, so each character keeps one consistent voice.

## Assets & licences
All sound effects and ambience are synthesized at runtime — no third-party audio files are bundled. Narration files
were generated locally with Kokoro-82M (Apache-2.0). Sensory UI (MIT) informed the engine design and instrument values.

## Controls
Header: mute (also `M`), volume slider, voices on/off, replay last line. Title screen: mute, volume, voices.
`prefers-reduced-motion` disables the page flip, jolt, snap and paper animations.

## QA (Chrome, this Mac)
Verified with a dev-only trace (`window.__unwrittenAudio.log`): context starts only after the first click; select tick
8 ms after pointer-down; page flip on state arrival and clue impact +341 ms; one prioritized cue per turn; Arthur's
bubble line in Grandpa (UK); ambience crossfades lobby → Room 204 → corridor → service passage → archive (ending);
partial-ending sting + Kokoro narration; mute suspends the context and cancels speech instantly; settings persist across
reloads; a full turn plays normally with sound off.
