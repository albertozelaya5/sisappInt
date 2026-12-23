# sisappInt — Master Roadmap

Current status: **Phases 3–12 complete.** Per-task progress: `docs/DEVELOPMENT-LOG.md`; the phase-4 review that motivated Phases 5–12 is `docs/PHASE-4-REPORT.md`.
Phases run sequentially (see `docs/DEVELOPMENT-LOG.md` for per-task progress).

## Legend

- ✅ done · 🟡 partial · ⬜ not started (planned)

## Implementation order

1. **Phase 4 — Core Interview Experience** ✅
2. **Phase 5 — Real-time Voice Interview Assistant** ✅
3. **Phase 6 — Advanced AI Coaching** ✅
4. **Phase 7 — Multi-Provider AI System** ✅
5. **Phase 8 — Interview Knowledge Base** ✅
6. **Phase 9 — Analytics and Personalization** ✅
7. **Phase 10 — UX and Product Polish** ✅
8. **Phase 11 — Testing and Security** ✅
9. **Phase 12 — Documentation and Distribution** ✅

---

## Phase 4 — Core Interview Experience 🟡

### 4.1 Behavioral Interviews (M2) — ⬜

- Question bank: static file `src/shared/contracts/behavioral-questions.ts`, competencies:
  Leadership, Teamwork, Conflict resolution, Problem-solving, Adaptability, Ownership,
  Communication, Decision-making (each question tagged with difficulty beginner/intermediate/advanced).
- Workspace `features/behavioral/`: competency filter + question shuffle; STAR editor with four
  textareas (S/T/A/R); answer timer; Save answer → `interviews:update` (appends to
  `details.answers`); self-scores 1–5 per part (stored in `answers[i].scores`).
- AI answer review (button): `interviews:review-answer` → scores + summary + missing points +
  stronger version (stored in `answers[i].review`).
- Progress: saved answers + per-competency progress displayed on `/behavioral`.
- **Blocks/errors:** none expected; integrates with the top-bar Practice pill.

### 4.2 System Design (M4) — ⬜

- `features/system-design/`: static prompt picker (URL shortener, chat, feed, rate limiter,
  distributed task queue, file sharing, key-value store); structured notes editor
  (`details.design`): functional/non-functional requirements, estimates (DAU, peak RPS, storage),
  components, trade-offs; phase stepper (requirements → estimates → high-level design → deep dive
  → trade-offs); "Critique my design" via assistant chat with a Markdown serialization of the notes;
  all autosaved with `interviews:update`.

### 4.3 Phone Screen Simulator (M5) — ⬜

- `features/phone-screen/`: setup dialog (role, company, format recruiter/technical/mixed,
  seniority, target 10/15/20/30 min) → stored in `details` via `interviews:create`; time-aware
  workspace with target length and time-remaining indicator; voice-free practice flow.

### 4.4 Screen Analyzer (M6) — ⬜

- Enhance the existing text page: paste (Ctrl+V), drag & drop, file picker; analysis modes:
  explain concept, analyze code, identify bugs, explain error, evaluate answer, suggest
  improvements, suggest concepts to study; structured sections; follow-up context preserved.
- Input model: pasted text, code snippets, questions, error messages, structured scenarios.

### 4.5 Coding Assistant (M3) — 🟡

- `features/coding/` coding workspace: statement/examples display, `approachNotes` textarea,
  solution editor (mono `Textarea` + `CodeBlock` preview), autosave to `details.code`/`details`
  via debounced `interviews:update`, Start-timed-practice via `StartPracticeButton`.

### 4.6 Phase acceptance criteria

- A user can answer 3 behavioral questions in one session; answers persist and reappear after
  restart; STAR structure is enforced; review stores scores.
- System design: notes persist and survive restart; AI critique uses the notes.
- Phone screen: configuration persists; time-remaining logic is correct.
- Screen analyzer: analysis works offline of the previous answers.
- Coding: notes/code typed in the workspace survive navigation and restart.

---

## Phase 5 — Real-time Voice Interview Assistant ⬜

### 5.1 Microphone input

- Renderer: `getUserMedia` + `MediaRecorder`; main: extend session permission handler to allow
  `audioCapture` only for trusted renderer URLs. Start/pause/resume/stop; microphone status;
  live activity meter; stop control; error and device-change handling; nothing recorded or stored
  by default.

### 5.2 Speech-to-text provider abstraction

- `SpeechToTextProvider` interface (`transcribe(audio) → string`, optional streaming `onPartial`).
- Providers:
  - **LocalWhisperProvider** — spawn `whisper.cpp` CLI (`whisper-cli`) with a configurable model
    file path (user-provided, or auto-discovered from a config dir). _Blocker: binary + model must
    be installed locally; the app only wraps the interface._
  - **WhisperCompatibleAPIProvider** — POST to `<apiBase>/audio/transcriptions` (OpenAI-compatible
    shape) with Bearer token.
- Configurable language: `whisper-lang` config keys (en/es…).

### 5.3 Question detection

- When a speech segment is finalized (silence threshold configurable, e.g. 1.2s) or user pauses,
  run an LLM classifier ("Is this a completed question? Cleaned question: …").
- Do not generate for incomplete/follow-up/clarification segments.

### 5.4 AI response generation

- `assistant:send` reuses the chat pipeline (module-aware). Answer modes: `DIRECT`, `EXPLANATION`,
  `CODE`, `STEP_BY_STEP`, `HINT`, `INTERVIEW_PRACTICE`. Programming questions include solution,
  complexity (time/space), edge cases, alternatives.

### 5.5 Voice output (TTS)

- `TextToSpeechProvider` interface (`speak(text)` → playback, with play/pause/stop).
- Providers:
  - **LocalProvider** — spawn `espeak-ng` or `piper` CLI (configurable binary + voice path).
  - _Blocker: external TTS like OpenAI speech is Phase 7 scope._

### 5.6 Real-time interface

- Status panel: mic state, current transcription, detected question, AI processing, answer,
  code block, controls, conversation history (open in assistant panel and history).

### 5.7 Phase acceptance criteria

- Explicit user action to start/stop; visible recording indicator; transcript persistence opt-in.
- Spanish and English transcription; no hidden recording.

---

## Phase 6 — Advanced AI Coaching ⬜

- Prompt templates module: `src/main/assistant/prompt-templates.ts` (per module, versioned).
- Coaching features: gap detection (from chat history + modules), related concepts, incorrect-answer
  explanation, context-aware follow-ups, user-tunable depth/length.

## Phase 7 — Multi-Provider AI System ⬜

- Providers (preserve `AiProvider` interface + registry): `openai`, `anthropic`, `gemini`,
  `openrouter`, `ollama` (local; model discovery via `/api/tags`, connectivity test, streaming),
  plus existing `claude-code` and `echo`.
- Config screen: credentials (secure storage), base URLs, model lists, health checks,
  retry/timeout policy, fallback selection.

## Phase 8 — Interview Knowledge Base ⬜

- New tables: `saved_questions`, `saved_answers` (or reuse `coding_problems` for code solutions).
- CRUD + search + tags/favorites + conversation continuation (migration 6 if needed).
- AI context retrieval: embed/summary of relevant saved items injected into chat context.

## Phase 9 — Analytics and Personalization ⬜

- Dashboard: sessions, questions answered, topics, coding/behavioral/design progress, mistakes,
  improvement over time. Reuse `stats:get` + extend.

## Phase 10 — UX and Product Polish 🟡

- Keep current system; light/dark themes, responsive, a11y, keyboard shortcuts, toasts, transitions,
  persistent preferences.

## Phase 11 — Testing and Security 🟡

- Unit/integration/IPC/DB/AI-provider/renderer tests; typecheck, eslint, prettier, build.

## Phase 12 — Documentation and Distribution 🟡

- README, architecture docs, provider guides (OpenAI, Ollama, Voice), dev + build instructions,
  release checklist, Forge packaging verification for Windows.

## Technical dependencies / blockers

| Dependency                                        | Status               | Notes               |
| ------------------------------------------------- | -------------------- | ------------------- |
| OpenAI / Anthropic / Gemini / OpenRouter API keys | external credential  | Phase 7             |
| Ollama binary + models                            | external service     | Phase 7             |
| whisper.cpp binary + model file                   | external tool + file | Phase 5 (local STT) |
| espeak-ng / piper binary                          | external tool        | Phase 5 (local TTS) |
| Win packager (electron-forge + maker-zip)         | local                | Phase 12            |

## Acceptance gates

- **Phase 4:** new module screens show loading/error/empty/success states; all data persisted;
  `pnpm check` green.
- **Phase 5:** mic permission flow works; STT provider configured; questions detected without
  assistant spam; TTS reads answers; all state persistent or opt-in.
- **Phases 6–8:** AI features work through the existing `assistant:send`/`complete` pipeline;
  knowledge search filters correctly.
- **Phases 9–12:** dashboard populated from real data; docs cover every new feature;
  `pnpm check` green; Forge packaging OK on Windows (documentation).
