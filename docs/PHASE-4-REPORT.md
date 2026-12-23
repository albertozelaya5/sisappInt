# Phase 4 Integration Review — report

**Date:** 2026-11-18
**Scope:** Core Interview Experience — Coding Assistant, Behavioral Interviews, System Design,
Phone Screen Simulator, Screen Analyzer.
**Method:** manual review of every module plus static verification (glob/grep over the tree) and
the commands requested by the task.

---

## 1. Test results

`pnpm check` — **passes** (`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test`):

| Command             | Result                                                         |
| ------------------- | -------------------------------------------------------------- |
| `pnpm typecheck`    | ✅ `tsc -p tsconfig.node.json` + `tsconfig.web.json`, 0 errors |
| `pnpm lint`         | ✅ `eslint .`, 0 problems                                      |
| `pnpm format:check` | ✅ prettier, all files conform                                 |
| `pnpm test`         | ✅ 2 files, 19 tests passed                                    |

Two issues found during the review were fixed first (see §2).

Test coverage (`src/main/persistence.test.ts`, `src/main/database/migrations.test.ts`):
settings CRUD + partial updates; AI provider config defaults/upserts/model validation; coding
problems CRUD, filters (status/difficulty/topic/search with escaped LIKE), duplicate-title
CONFLICT; interview sessions (one active at a time, status transitions, `endedAt`/duration);
module details validation and module/kind mismatch rejection; `interviews:create` completing the
previous active session; problem↔session↔conversation↔feedback links and cleanup on delete;
`assistant:send` linking conversations to sessions; `feedback:create`/`feedback:list` and the
session's `conversationCount`/`feedbackCount`; conversations continue/rename/delete with message
cascade; unknown/disabled-provider errors; `stats:get` aggregation. Migrations: fresh-schema table
list, idempotency, v2→v3 upgrade preserving data, refusing newer schemas.

**Gaps in tests (review):** no harness tests assert the missing-F1 behaviors from the plan
(session context in provider requests, no solution leak), because those features don't exist yet.

---

## 2. Fixes applied during the review ("issues introduced during Phase 4")

1. **`src/desktop/window-utils.ts` deleted** (was untracked, dead code). Nothing imported it, and
   `pnpm lint` failed on it: the `src/desktop` directory isn't in `tsconfig.node.json`
   (which covers `src/main`, `src/preload`, `src/shared`, `src/types`), and the file itself calls
   `window.setWindowButtonVisibility` and `process.dlopen('user32.dll')`, which don't exist on a
   BrowserWindow (security boundary). Deleted, with the empty directory.
2. **Prettier formatting:** `src/main/desktop/main-window.ts` and `src/renderer/styles/globals.css`
   failed `pnpm format:check`; fixed with `pnpm exec prettier --write`.

---

## 3. Verification by objective

### 3.1 Navigation and routing ✅

- Hash router in `src/renderer/app/app.tsx`: `/`, `coding`, `screen-analyzer`, `behavioral`,
  `system-design`, `phone-screen`, `history`, `history/:conversationId`, `settings`, catch-all
  `*`. All five practice modules have routes.
- `NAV_GROUPS` (sidebar) built from `PRACTICE_MODULE_IDS` with `MODULES[id]` label/icon/path — all
  five modules reachable; Dashboard, Library(History), Settings present.
- `moduleForPath()` returns the right module per prefix; everything else → `general`.
- Dashboard `ModuleQuickAccess` links to each module path.

### 3.2 Database persistence and relationships ✅

- SQLite `node:sqlite` (shipped with Electron): `WAL`, `foreign_keys = ON`, `busy_timeout = 5000`
  (`src/main/database/database.ts`); `runMigrations` with `PRAGMA user_version`.
- Migrations **v1–v3**: `settings`; `conversations`/`messages`; `ai_provider_configs`;
  `coding_problems` + `coding_problem_topics`; `interview_sessions` (with the module CHECK);
  `conversations.interview_session_id` FK → `interview_sessions` ON DELETE SET NULL;
  `interview_feedback` (with rubric `details`, JSON-validated columns).
- Relationships exercised by tests: session→conversations (cascade-unlink), session→feedback
  (cascade), problem→sessions (`sessionCount`), problem→topics (cascade).
- Noted (§8): planned migrations 4 (feedback provenance) and 5 (`message_attachments`) don't
  exist; `details` JSON stays backward compatible (`json()` falls back to defaults).

### 3.3 IPC contracts and Zod validation ✅

- **24 channels** in `src/shared/ipc/channels.ts`:
  `app:get-info`; `settings:get|update`; `ai:list-providers|update-config`; `assistant:send`;
  `conversations:list|get|rename|delete`; `interviews:list|get|create|update|delete`;
  `problems:list|get|create|update|delete`; `feedback:list|create|delete`; `stats:get`.
- Contracts in `src/shared/ipc/contracts.ts` are `satisfies Record<IpcChannel, IpcContract>` —
  exhaustive; `register-ipc.ts` re-validates inputs and outputs (a handler can't leak extra
  fields), maps errors, and rejects non-trusted senders (`isTrustedRendererUrl` on the main frame).
- Zod v4 strict objects everywhere; shared helpers (`common.ts`) — no duplicated schema logic in
  the handlers.

### 3.4 AI provider integration and module-specific prompts ✅ (prompts) / ⚠️ (structured output)

- `AiProvider` interface (`getStatus`, `complete` with `model`/`timeoutMs`/`signal`) — implemented
  by `ClaudeCodeProvider` (CLI, writes per-system-prompt files to `userData/claude-code-workdir`,
  model options `sonnet`/`haiku`) and `EchoProvider` (offline test double).
- `buildSystemPrompt(module, displayName)` (`src/main/assistant/module-prompts.ts`) has
  module-specific prompts for **general, coding, screen-analyzer, behavioral, system-design,
  phone-screen** — matches the five modules.
- ⚠️ No structured output: `aiCompletionResultSchema` returns `text` only; no `capabilities` on
  providers; no `completeStructured()`. (Per `docs/PHASE-4-PLAN.md` D3/D4, M1 F2.)
- ⚠️ No session context in the AI flow: `AssistantService.send` sends only the module prompt +
  the last 20 chat messages. The session's problem statement, design prompt, current question,
  role, or elapsed time never reaches the model (M1 F1 gap).

### 3.5 Practice session associations ✅

- `interviews:create` completes the previous active session; one active at a time;
  `coding_problem_id` set from coding sessions (`StartPracticeButton` on the coding page passes it).
- `conversations.interview_session_id` filled on creation; verified by test
  (`reply.conversation.interviewSessionId === session.id`).
- Top bar shows `ActiveSessionIndicator` (title, live `ElapsedTime`, End button); History's
  Practice view lists sessions (module icon, status, duration, conversation count, actions:
  Show conversations / End / Delete). Stale ids self-heal.

### 3.6 Conversation history and feedback persistence ✅ (history) / ⚠️ (feedback)

- Conversations: persisted with messages, title derived from first message, per-module filters,
  module kept when continuing, message-count previews, ConversationPage, rename/delete.
- ⚠️ Feedback: the `interview_feedback` table + `feedback:list/create/delete` channels exist, but
  **nothing creates feedback** — no UI, no `feedback:generate` (verified by grep: no renderer usage
  of `feedback:*`, `queryKeys.feedback`, `FeedbackRepository` outside tests/handlers).

### 3.7 Loading, error, empty, success states ✅

- `LoadingIndicator` (skeleton for content, dots for assistant), `ErrorState` (inline/block with
  retry, toast via query client), `EmptyState` everywhere: module pages, assistant panel, History
  (conversations + practice), Problem bank, conversation page, "AI provider not connected" in the
  assistant. `ActiveSessionIndicator`/`StartPracticeButton` have pending/loading states.
- Error codes: `VALIDATION_ERROR` (form + IPC), `NOT_FOUND` (conversation/problem/session),
  `CONFLICT` (problem title duplicate), `PROVIDER_ERROR` (provider down/disabled),
  `DATABASE_BUSY` (retryable), `DATABASE_ERROR`/`INTERNAL_ERROR`.

### 3.8 TypeScript strict compliance ✅

`tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`,
`noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`,
`verbatimModuleSyntax`, `useUnknownInCatchVariables`. Both tsconfigs pass.

### 3.9 Electron security boundaries ✅

- `main-window.ts`: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`,
  `webSecurity: true`, `webviewTag: false`, `allowRunningInsecureContent: false`,
  `spellcheck: false`, content protection.
- `preload.ts`: frozen bridge (`Object.freeze`), channel allow-list; renderer only sees
  `window.desktop.invoke` + `platform`.
- `security.ts`: `isTrustedRendererUrl`, `hardenWebContents` (navigate/redirect guards, no
  webviews), `applySessionSecurity` — only `clipboard-sanitized-write`, checked against the trusted
  URL. `web-contents-created` → `hardenWebContents` on every window.
- `main.ts`: single-instance lock, `second-instance` focus, quit-time DB close, squirrel startup.

### 3.10 Duplicated logic / unnecessary abstractions (review notes)

- **No real duplication found** of the kind in scope; `deleteResultSchema`, `idSchema`,
  `scoreSchema`, `stringListSchema`, `buildUpdate`, `sql.ts` row helpers, `deriveConversationTitle`,
  `queryKeys`/`invalidationGroups` are single-purpose shared utilities.
- Minor duplications: (a) `interview_sessions.module CHECK` duplicates the `ModuleId` union in
  `modules.ts` (both sources of truth; `DETAILS_KIND_BY_MODULE` already maps module→details kind,
  so the CHECK could be generated); (b) `FEEDBACK_KINDS` (`feedback.ts`) mirrors the union of
  details kinds (`behavioral`/`system-design`/`phone-screen`/`coding`/`general`) — acceptable
  while feedback is manual, but worth generating; (c) `BEHAVIORAL_COMPETENCIES`
  (`interview-sessions.ts`) has no UI counterpart yet (see §8).
- Verified single-surface decision (`docs/PHASE-4-PLAN.md` D1): the generic chat remains the one
  conversational surface; module workspaces are panels. Held.

---

## 4. Module status (implemented vs. Phase 4 spec)

| Module                     | Status | What works today                                                                                                                                                                                                                         | Missing (per Phase 4 spec + plan)                                                                                                                                                                                  |
| -------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Coding Assistant**       | 🟡     | Problem bank CRUD (status/difficulty/topic/favorites/search, duplicate-title conflict), favorites, `SavedProblemsCard`, "Practice with assistant" (session-linked, prefilled prompt), code-highlight chat, session timer, stats, history | No dedicated workspace UI; problem statement/solution editor + `approachNotes` context only via the prefilled message; no hint ladder; no solution editor; no "save as problem" action; no rubric feedback         |
| **Behavioral Interviews**  | ⬜     | STAR schema (`behavioralAnswerSchema`: question, competency, situation/task/action/result, duration, self-scores) + generic timed session; STAR-style prompts                                                                            | No question bank (no `behavioral-questions.ts`; `BEHAVIORAL_COMPETENCIES` enum is unused by any UI), no STAR answer editor/timer, no per-answer AI review, no feedback generation, no competency progress tracking |
| **System Design**          | ⬜     | Generic interviewer-style chat + timed session                                                                                                                                                                                           | No canvas/components/edges, no prompt picker (no `system-design-prompts.ts`), no structured notes editor (`systemDesignSessionSchema` unused), no phase guide, no "critique my design", no rubric feedback         |
| **Phone Screen Simulator** | ⬜     | Generic interviewer-style chat + timed session                                                                                                                                                                                           | No setup dialog (role/company/format/seniority/target length), no time-awareness/wrap-up, no evaluation, no overlay interaction                                                                                    |
| **Screen Analyzer**        | ⬜     | Text-only chat ("paste the text of a problem/error/diagram"; capture not implemented yet)                                                                                                                                                | No structured analysis modes (inputs/constraints/edge cases/plan), no results sections, no image input (paste/drop/file/capture), no attachment persistence (`message_attachments`)                                |

---

## 5. Architecture (unchanged during review)

- **Layered:** renderer (React/TS, TanStack Query + persisted Zustand) → preload bridge → main
  (`ipcMain.handle`) → SQLite. No Electron imports in services/repos/test harness, so tests use
  the real graph on `:memory:` SQLite.
- **State:** records → TanStack Query (loading/error/invalidation); client-only → persisted
  Zustand (`interview-session-store`: active session id, per-module open conversation and
  composer drafts).
- **Provider access:** only the main process (credentials never reach the renderer).
- **Transactions:** `transaction()` (BEGIN IMMEDIATE) around multi-step writes; `foreign_keys ON`.
- **Per-module data:** in `interview_sessions.details` (JSON, validated); one active session per
  module at a time.

---

## 6. Database migrations (as of this review)

| Version | Name                           | Objects                                                                                                                                                                                                                                        |
| ------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1       | `create_settings`              | `settings`                                                                                                                                                                                                                                     |
| 2       | `create_sessions_and_messages` | `sessions` (later renamed `conversations`), `messages`, indexes                                                                                                                                                                                |
| 3       | `interview_domain`             | rename + `ai_provider_configs`, `coding_problems`, `coding_problem_topics`, `interview_sessions`, `conversations.interview_session_id`, `interview_feedback`; data migration from `settings` (`claudeCodeModel` → `ai_provider_configs.model`) |

**Planned but not yet present (per `docs/PHASE-4-PLAN.md`):** migration 4 `feedback_provenance`
(`source`/`provider_id`/`model` on `interview_feedback`), migration 5 `message_attachments`
(image BLOBs for Screen Analyzer).

---

## 7. New IPC channels (since phase 3)

| Channel                                                              | Input → Output                                 | Notes                                                 |
| -------------------------------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------- |
| `interviews:list`                                                    | filters → sessions                             | `module`, `status`, `limit`                           |
| `interviews:get`                                                     | `{id}` → session (with counts)                 |                                                       |
| `interviews:create`                                                  | module/title/problem/details                   | completes previous active session                     |
| `interviews:update`                                                  | patch → session                                | stamps `ended_at` when leaving `active`               |
| `interviews:delete`                                                  | `{id}` → `{deleted}`                           | cascades feedback; unlinks conversations              |
| `feedback:list`                                                      | `{interviewSessionId}` → feedback[]            |                                                       |
| `feedback:create`                                                    | input → feedback                               | stores rubric `details`; nothing calls it from the UI |
| `feedback:delete`                                                    | `{id}` → `{deleted}`                           |                                                       |
| `problems:list`                                                      | filters → problems[]                           | escaped-LIKE search, favorites                        |
| `problems:get`/`create`/`update`/`delete`                            | —                                              | used by Coding Assistant bank                         |
| `assistant:send`                                                     | module/conversation/session/providerId/content | context: last 20 messages + module prompt             |
| `conversations:*`, `stats:get`, `settings:*`, `ai:*`, `app:get-info` | —                                              | phase 3 infra reused                                  |

---

## 8. Known limitations (documented; Phase 5 will address)

Infrastructure (per plan):

1. **No session context in prompts (F1).** The AI never sees the session's problem statement,
   design prompt, current question/role or elapsed time on any turn.
2. **No structured output (F2/D3/D4).** `complete()` returns free text; providers declare no
   capabilities; no JSON-schema/repair-retry path exists.
3. **No feedback UI (F4).** No `FeedbackCard`/`SelfAssessmentDialog`/AI generation; nothing
   creates `interview_feedback` automatically.
4. **No practice-session page or end-session flow (F5/F6).** Pill "End" + list actions only.
5. **No cancel (F7/D11).** No abort registry; `AiCompletionOptions.signal` unused by the chat path.
6. **Screens' `details` fields are dead.** `behavioral.answers[]`, `systemDesign.design`,
   `phoneScreen.role/company`, coding `approachNotes` — persisted but never read/written by UI.
7. **Missing planned migrations** 4 (feedback provenance) and 5 (`message_attachments`).

Module workspaces: 8. Behavioral: no question bank, no STAR editor/timer, no per-answer review, no progress tracking. 9. System Design: no canvas, no prompt picker, no notes editor, no phase guide, no feedback. 10. Phone Screen: no setup dialog, no time awareness, no wrap-up, no evaluation. 11. Screen Analyzer: text-only input; no image capture/paste-preview/paste-file flow. 12. Coding: no solution editor/hints/save-as-problem/rubric. 13. Practice overlay (D10) not built; `overlay-store` and capture preferences are stored but
unused. 14. No AI-side blockers: Gemini-style structured prompts (plan D3, spike S1/S2) unverified.

Cleanup-only item: the deleted dead file (`src/desktop/window-utils.ts`) and 2 prettier fixes.

---

## 9. Recommended next steps for Phase 5 (not started here)

1. **Commit the Phase 4 tree** (plan R1/P1 — diffs need a clean base).
2. **Foundation:** implement F1 `buildPracticeContext()` (module-specific, ≤8k chars, never the
   coding `solution`) and attach it to `assistant:send`; add a harness test that the provider
   request contains the problem statement but not the solution.
3. **Structured output:** D3 `completeStructured()` (+ spike S1) and D4 `capabilities` on
   descriptors; Echo disables structured-only actions with an explanation.
4. **Feedback:** F3 `feedback:generate` (session + transcript + module rubric, `source = 'ai'`),
   F4 `FeedbackCard` + `SelfAssessmentDialog`, F6 end-session dialog.
5. **Behavioral (M2):** question bank by competency (replace/extend `BEHAVIORAL_COMPETENCIES`),
   STAR answer editor, timer, self-scores, `interviews:review-answer`.
6. **System Design (M4), Phone Screen (M5), Screen Analyzer (M6)** per plan milestones.
7. **Cancel (F7/D11)** — `assistant:cancel` with an abort registry; Stop button in the composer.
8. Tests for new flows: FakeProvider with scripted replies; feedback/structured/diff tests.
