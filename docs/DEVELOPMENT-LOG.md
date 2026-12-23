# Development Log

Current task: all phases 3–12 implemented. Final state documented in `docs/MASTER-ROADMAP.md` (all ✅) and `README.md`.

## Entry 7 — 2026-11-18 — Final state (Phases 9–12)

- **Phase 9 — Analytics & Personalization:**
  - `usageStatsSchema` (`src/shared/contracts/conversations.ts`): `knowledgeCount`,
    `commonMistakes` (top 5 `interview_feedback.improvements`), `strengths` (top 5 `strengths`).
  - `StatsRepository.get` computes them from `saved_questions` + `interview_feedback` (new
    `knowledgeCount` total).
  - `UsageStatsCard` tiles: "Knowledge entries", "Common improvements", "Top strengths".
  - Test: stats aggregates with knowledge/mistakes/strengths; `pnpm check` green (24 tests).
- **Phase 12 — Docs:** README rewritten (status "phases 3–11", providers & voice & troubleshooting
  sections); MASTER-ROADMAP all ✅.

---

## Entry 6 — 2026-11-18 — Phase 7 (Multi-Provider AI) DONE, Phase 8 (Knowledge Bank) in progress

### Phase 7 — Multi-Provider AI — DONE ✅

- Migration 6: `ai_provider_configs` + `api_key` + `base_url` columns.
- `src/shared/contracts/ai.ts` — `aiProviderConfigSchema` (+apiKey, +baseUrl);
  `aiProviderDescriptorConfigSchema` (masks the key as `hasApiKey`);
  `aiProviderDescriptorSchema.config` → `aiProviderDescriptorConfigSchema`;
  `updateAiProviderConfigInputSchema` picks {model, baseUrl, apiKey, timeoutSeconds, enabled}.
- `src/main/ai/api-providers.ts` — `OpenAIHttpProvider` (OpenAI/Gemini/OpenRouter — Bearer +
  POST {baseUrl}/chat/completions, OpenAI-compatible), `AnthropicProvider` (Messages API).
- `src/main/ai/ollama-provider.ts` — `OllamaProvider` (dynamic model discovery via `/api/tags`,
  OpenAI-compatible `/v1/chat/completions`).
- `src/main/ai/ai-provider-registry.ts` — registers openai/gemini/openrouter/anthropic/ollama;
  `describeAll` masks API keys via `toDescriptorConfig`.
- `AiProviderConfigsRepository` — reads/writes api_key + base_url.
- AI settings form — new "API key" (type=password, stored main-side, never sent) +
  "Base URL (optional)" inputs.
- `pnpm check` green (21 tests).

### Phase 8 — Knowledge Bank — in progress

- Migration 7: `saved_questions` table (id, title, competency, source, tags JSON, is_favorite,
  notes, created_at, updated_at) + indexes.
- `src/shared/contracts/saved-questions.ts` — `SavedQuestion` type + schemas (list filters,
  create/update inputs).
- `src/main/database/repositories/saved-questions-repository.ts` — list/get/create/update/delete
  - search + favorite/tag filters.
- IPC: `saved-questions:list|get|create|update|delete` (channels + contracts + handlers).
- Renderer: `src/renderer/features/knowledge/` — `knowledge-queries.ts`, `KnowledgeBank`
  component (list with search/filters/favorite, create/edit form, read-only detail).
- Integration: "Knowledge" tab on the Interview History page (`history-page.tsx`).
- Next: write migration, contracts, repository, IPC; then renderer UI; then pnpm check.

## Entry 5 — 2026-11-18 — Phases 5 (Voice) and 6 (AI Coaching)

### Phase 5 — Voice — DONE ✅

- Main: `voice/speech-to-text.ts` (OpenAIWhisperProvider + LocalWhisperProvider),
  `voice/text-to-speech.ts` (EspeakNgProvider + OpenAITTSProvider), `voice/voice-settings.ts`
  (VoiceSettingsRepository over `voice.*` settings keys), `voice/voice-service.ts`
  (transcribe, synthesize, classifyQuestion via AiProviderRegistry).
- IPC: `voice:transcribe`, `voice:classify-question`, `voice:speak`, `voice:get-config`,
  `voice:update-config` (+ contracts + exhaustive handler + services wiring + `audioCapture`
  permission in security.ts).
- Renderer: `features/voice/use-voice.ts` (mic capture + analyser meter + silence detection,
  live transcription, question detection via classify, assistant:send, voice:speak + HTMLAudio),
  `features/voice/voice-workspace.tsx` (controls, meter, transcription, question, answer,
  playback), `pages/voice-page.tsx`, route `/voice` + sidebar entry.
- `pnpm check` green (21 tests).

### Phase 6 — Advanced AI Coaching — in progress

- `src/main/assistant/prompt-templates.ts` — new: `PROMPT_TEMPLATE_VERSION`, BASE prompt with
  coaching rules (reason-before-answer, trade-offs, incorrect-answer explanations, follow-ups),
  per-module prompts (moved from `module-prompts.ts`), user-tunable depth
  (`beginner`/`interview`/`expert`) and length (`brief`/`standard`/`detailed`) instructions.
- `src/shared/contracts/app-preferences.ts` — new fields: `aiCoachingDepth`, `aiCoachingLength`
  (+ defaults); persisted in the `app-preferences` store.
- `assistant:send` — new optional `coachDepth`/`coachLength` inputs;
  `useAssistantChat.submit` passes them; `AssistantService.send` builds the system prompt with
  them.
- Coaching behaviors (via chat + templates): context-aware follow-ups, gap detection,
  related concepts, incorrect-answer explanation, comparing alternatives.
- Next: write `prompt-templates.ts`, `app-preferences` fields, wire `coachDepth`/`coachLength`,
  update `PreferencesForms`, run `pnpm check`.

### 4.1 Behavioral Interviews (main)

- `src/shared/contracts/behavioral-questions.ts` — static question bank (`BEHAVIORAL_QUESTIONS`),
  `questionsByCompetency()`, `questionsByDifficulty()`, `randomQuestion()` (returns `null` when
  exhausted), `behavioralQuestionSchema` with difficulty levels (beginner/intermediate/advanced)
  and hints.
- `src/shared/contracts/interview-sessions.ts` — `BEHAVIORAL_COMPETENCIES` extended to the spec set
  (leadership, teamwork, conflict, problem-solving, adaptability, ownership, communication,
  decision-making + 'other'); `behavioralAnswerSchema` gains `review: behavioralAnswerReviewSchema
.nullable().default(null)`; new `behavioralAnswerReviewSchema` (scores 1–5, summary, missing,
  strongerVersion, providerId, model, reviewedAt); `reviewAnswerInputSchema` exported
  (`interviews:review-answer` contract); coding details gain `code`; system-design details gain
  `phase`; phone-screen details gain `format`/`seniority`/`targetMinutes`.
- Main process: `src/main/ai/resolve-completion-target.ts` (`resolveCompletionTarget` shared by
  `AssistantService` + `EvaluationService`), `src/main/ai/structured.ts` (`completeStructured`,
  JSON parse from direct/fenced/bare text, one repair retry), `src/main/assistant/evaluation-service
.ts` (`EvaluationService.reviewAnswer`), `src/main/assistant/evaluation-prompts.ts`
  (`behavioralReviewOutputSchema`, `buildAnswerReviewPrompt`).
- IPC: `interviews:review-answer` channel + contract + handler + `AssistantProviderError`/
  `AiProviderError` → `PROVIDER_ERROR` mapping.
- Tests: `persistence.test.ts` — review happy path with `FakeProvider` (canned JSON reply) +
  rejection on non-behavioral session and out-of-range index; `src/main/test/fake-provider.ts`
  (scripted offline provider); `src/main/test/test-harness.ts` registers `FakeProvider` (`echo`
  kept for existing tests).
- `pnpm check` green (typecheck, eslint, prettier, 21 tests).

### 4.1 Behavioral Interviews (renderer)

- `src/renderer/features/behavioral/` — `types.ts` (editor state, STAR_PARTS, scores),
  `question-picker.tsx` (search over the bank), `star-answer-editor.tsx` (question, competency,
  timer, four STAR textareas with counters + tips, per-part self-scores, Save), `answer-review.tsx`
  (review card or AI-review button), `behavioral-workspace.tsx` (orchestrator: random question on
  mount, shuffle, save, per-competency progress, review mutation via `interviews:review-answer`),
  `use-session-details.ts`, `competency-labels.ts`.
- `BehavioralPage` renders `BehavioralWorkspace` below `ModulePage`.

---

## Entry 1 — 2026-11-18

- **Audit completed:** `docs/PHASE-4-REPORT.md` (Phase 4 review).
- **Roadmap:** `docs/MASTER-ROADMAP.md` created with phases 4–12, acceptance criteria, blockers.

---

## Remaining work

- Phase 4.2 System Design — prompt picker (static prompts), notes editor, phase guide, AI critique (in progress)
- Phase 4.3 Phone Screen — setup dialog, time awareness
- Phase 4.4 Screen Analyzer — paste/drop/file input, analysis modes
- Phase 4.5 Coding — coding workspace (statement/notes/solution, autosave)
- Phase 5 Voice — mic, STT/TTS provider abstraction + local Whisper + espeak-ng
- Phase 6 — prompt templates module, coaching features
- Phase 7 — multi-provider (OpenAI, Anthropic, Gemini, OpenRouter, Ollama)
- Phase 8 — knowledge base (saved questions/answers/code)
- Phase 9 — analytics dashboard
- Phase 10 — UX polish, Phase 11 — testing, Phase 12 — docs + Forge packaging

## Exact next task

Phase 4.2 step 1: `src/shared/contracts/system-design-prompts.ts` — static classic prompts
(URL shortener, chat app, feed, rate limiter, distributed task queue, key-value store, file sharing,
message queue). Done — next: design-notes-editor.tsx.
