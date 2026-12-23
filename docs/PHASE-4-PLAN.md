# Phase 4: Core Interview Experience — plan

Status: **plan only, nothing implemented.** Written against the working tree of
`feat/state-and-persistence` (phase 3, uncommitted) on 2026-11-18.

Phase 3 built the data layer: sessions, details, feedback, problems. The modules don't use most
of it yet. Every module page is the same generic `ModulePage`: starter prompts that prefill a free
chat, plus a list of past conversations. Phase 4 turns each module into a guided practice flow.
It builds on the existing tables, contracts and assistant pipeline instead of adding parallel
ones.

---

## 1. Preconditions

| #   | Item                                                                                                                                                                         | Why it blocks phase 4                                                                                       |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| P1  | **Commit phase 3.** About 48 modified and 40 new files are uncommitted on `feat/state-and-persistence`.                                                                      | Phase 4 changes the same files. It needs a clean base to diff and review against.                           |
| P2  | **Decide on the window chrome.** `main-window.ts` now has `frame: false`, `transparent: true` and `skipTaskbar: true`, and `globals.css` makes all of `#root` a drag region. | See R2: no window controls, no taskbar entry, no resizing on Windows, and no text selection outside inputs. |
| P3  | `pnpm check` passes on the phase 3 tree.                                                                                                                                     | Baseline for "no regressions".                                                                              |

---

## 2. Audit

### 2.1 Infrastructure that already exists

| Layer             | What exists                                                                                                                                                                                        | Reuse in phase 4                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| IPC               | Typed channel list, Zod in/out contracts, exhaustive `IpcHandlers`, trusted-sender check, error envelope and mapping                                                                               | Every new channel follows the README's 4 steps. No changes to the mechanism.                             |
| AI                | `AiProvider` interface (`getStatus`, `complete` with `model`, `timeoutMs` and `signal`), a registry, the Claude Code CLI provider (no tools, safe mode) and Echo                                   | Add optional capabilities (structured output, images). Same interface.                                   |
| Assistant         | `AssistantService.send`: resolve provider → check status → last 20 messages → one module system prompt → persist the exchange in one transaction                                                   | Add session context. Factor out provider resolution for a second AI service.                             |
| DB                | Migrations v1–v3, STRICT tables, a JSON `details` column validated per module (`interviewDetailsSchema`), feedback with rubric `details`, the problem bank with topics, stats                      | One new migration for feedback provenance, and one later for attachments.                                |
| Practice sessions | Create (completes the previous active one) / update / delete / list; `codingProblemId` link; conversations linked at creation; top-bar pill with timer and End                                     | The spine of every module flow.                                                                          |
| Renderer          | TanStack hooks per feature, declarative `meta.invalidates`, persisted Zustand stores with schemas, `ChatMessage`/`CodeBlock`, empty, error and loading states, `ConfirmDialog`, `FormCard`, toasts | Module workspaces are composed from these.                                                               |
| Tests             | `createTestApp()` runs on in-memory SQLite and accepts an injected `AiProviderRegistry`. The real handlers run in tests.                                                                           | A `FakeProvider` with canned structured replies covers all new AI flows. No CLI calls in tests.          |
| Security          | CSP (`img-src 'self' data:`), all permissions denied except clipboard writes, navigation guards                                                                                                    | Images go through `data:` URLs, so no CSP change. Capture runs in main, so no renderer media permission. |

### 2.2 Things that exist but nothing uses

These are the main inputs to phase 4. They were modeled in phase 3, but no screen or service
reads or writes them.

| Item                                                                                          | Where                                | State                                                                                  |
| --------------------------------------------------------------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------- |
| `interview_feedback` + `feedback:list/create/delete`                                          | repo, IPC, tests                     | **No renderer hook, no UI, nothing creates feedback.** `queryKeys.feedback` is unused. |
| `details.kind = 'behavioral'` → `answers[]` (STAR, self-scores)                               | `interview-sessions.ts`              | Always `[]`. No editor.                                                                |
| `details.kind = 'system-design'` → `design` (requirements, estimates, components, trade-offs) | same                                 | Always `null`. No editor.                                                              |
| `details.kind = 'phone-screen'` → `role`, `company`                                           | same                                 | Always empty. No setup form.                                                           |
| `details.kind = 'coding'` → `language`, `approachNotes`                                       | same                                 | Always empty.                                                                          |
| `settings.screenCapture` (source, format, quality, maxWidth, confirm, keepInHistory)          | settings form in Settings → General  | Saved, but no capture code anywhere.                                                   |
| `overlay-store` (position, opacity, fontScale, showTimer, compact)                            | settings form                        | Saved, but no overlay component.                                                       |
| `AiCompletionOptions.signal`                                                                  | provider                             | Supported by both providers, but nothing can abort a request.                          |
| Session-linked conversations                                                                  | `conversations.interview_session_id` | Linked and counted, but the **AI never sees the session** (problem, role, prompt).     |

### 2.3 Module status

Legend: ✅ works end to end · 🟡 partial · ⬜ placeholder (only the generic chat page).

| Module                     | Status | Works today                                                                                                                                                                                            | Missing                                                                                                                                                                                                                                                                                                    |
| -------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Coding Assistant**       | 🟡     | ✅ Problem bank CRUD (filters, search, favorites, status, topics). ✅ "Practice with assistant" starts a session linked to the problem and prefills a prompt. ✅ Coaching chat with code highlighting. | The assistant doesn't get the problem as context; it only gets the prefilled message, and only for the first turn. No solution editor or `approachNotes` in the session. No way to save a problem the assistant suggested. No coding feedback or rubric. Problem status isn't updated when a session ends. |
| **Behavioral Interviews**  | ⬜     | ✅ Chat with a STAR prompt. ✅ Generic timed session.                                                                                                                                                  | Question selection and question bank. STAR answer editor writing `details.answers`. Per-answer AI review. Self-scores. Session feedback. Answer timer.                                                                                                                                                     |
| **System Design**          | ⬜     | ✅ Chat with an interviewer-style prompt. ✅ Generic timed session.                                                                                                                                    | Prompt selection. Structured notes editor (`details.design`). Phase guidance (requirements → estimates → design → deep dive → trade-offs). "Critique my design" with the notes as context. Feedback with the system-design rubric.                                                                         |
| **Phone Screen Simulator** | ⬜     | ✅ Chat with a play-the-interviewer prompt. ✅ Generic timed session.                                                                                                                                  | Setup (role, company, format, length) stored in `details`. An interviewer persona that knows the setup on every turn. Target duration, time remaining, wrap-up. End-of-screen summary and feedback. The compact practice overlay.                                                                          |
| **Screen Analyzer**        | ⬜     | ✅ Text-only analysis chat. ✅ Capture preferences saved.                                                                                                                                              | Any image input: paste, drop, file or capture. Preview and confirm. Provider image support. Optional history of kept images. The page note even says "Image input is planned for a later phase".                                                                                                           |

### 2.4 Cross-cutting gaps

1. **No session context in prompts.** `buildSystemPrompt(module, displayName)` is the same for
   every conversation in a module. Every guided flow needs the session's data (problem statement,
   role, design prompt, current question) on every turn, not just in the first message.
2. **No structured AI output.** Feedback, answer reviews and problem drafts need JSON validated
   by Zod. Today `complete()` returns free text only.
3. **No feedback UI** and no screen for a single practice session. History only filters
   conversations by `?session=`.
4. **No cancel.** A Claude Code call can take up to the configured timeout (180 s by default), and
   the user can't stop it.
5. **Ending a session is a dead end.** The top-bar End button sets `completed` and nothing follows:
   no summary and no feedback prompt.

---

## 3. Technical decisions

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Rationale                                                                                                                                                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | **The chat stays the single conversational surface.** Module workspaces are structured panels next to the existing `AssistantPanel`, not new chat UIs. They talk to the assistant through `assistant:send`, or by prefilling the composer with `openAssistantWithDraft`.                                                                                                                                                                                    | No duplicate chat, persistence or history code. Every exchange still lands in Interview History.                                                                                                                                                               |
| D2  | **Session context goes in the user turn, not the system prompt.** `AssistantService` finds the conversation's practice session and adds a `<practice-context>` block before the transcript. The system prompt stays one static text per module.                                                                                                                                                                                                             | `ClaudeCodeProvider` writes each distinct system prompt to `prompts/<hash>.md` and never deletes them, so per-session prompts would pile up files. User-authored text also stays out of the system role. **The problem's `solution` field is never included.** |
| D3  | **Structured output through one helper:** `completeStructured(provider, request, schema)`. It uses Claude Code's `--json-schema` when the provider supports it (the flag is in the installed CLI; Zod 4's `z.toJSONSchema` produces the schema, so no new dependency). Otherwise it asks for a fenced JSON block. Either way the result is validated with the same Zod schema, with one repair retry and then a `PROVIDER_ERROR`.                           | One place to harden. The main process validates everything before it touches SQLite.                                                                                                                                                                           |
| D4  | **Providers declare `capabilities: { structuredOutput: boolean; images: boolean }`.** It's an optional field, defaulting to false. It goes into `aiProviderDescriptorSchema` so the UI can disable an action and explain why.                                                                                                                                                                                                                               | Echo can't produce real feedback. Buttons show "Not available with Echo" instead of failing.                                                                                                                                                                   |
| D5  | **A new `EvaluationService`** handles non-chat AI tasks: session feedback, behavioral answer review and problem drafts. It shares provider resolution with `AssistantService` through an extracted `resolveCompletionTarget()` (provider lookup, enabled check, status check, model choice).                                                                                                                                                                | Today that logic lives inside `AssistantService.send`. Extracting it is the only refactor of existing code planned.                                                                                                                                            |
| D6  | **AI feedback reuses `interview_feedback`.** Migration 4 adds provenance columns (`source`, `provider_id`, `model`). Manual self-assessments are rows with `source = 'self'`.                                                                                                                                                                                                                                                                               | The table, rubric schemas, cascade and counts already exist.                                                                                                                                                                                                   |
| D7  | **Module data stays in `interview_sessions.details` (JSON).** New fields are added only with `.default(...)` or `.optional()`, and a test reads JSON written in the old shape.                                                                                                                                                                                                                                                                              | See R3: `json()` falls back to the default when parsing fails, so adding a required field would silently reset existing sessions.                                                                                                                              |
| D8  | **Coding problem drafts reuse the existing CRUD.** `problems:draft` returns _unsaved_ `codingProblemFields`. They prefill the existing `ProblemFormDialog`, which saves through `problems:create`.                                                                                                                                                                                                                                                          | No second create path. Title conflicts and validation are handled where they already are.                                                                                                                                                                      |
| D9  | **Screen Analyzer images:** the renderer scales them down to `maxWidth` on a canvas and sends them as base64 inside `assistant:send`, with a size cap. The capture source list and the grab run in main (`desktopCapturer`). Region selection is a crop step in the renderer on the grabbed image. Images are stored only if `keepInHistory` is on (migration 5, `message_attachments` as BLOBs). Otherwise the message keeps an `[image not kept]` marker. | No extra windows, no renderer media permission, cascade delete works, and `data:` URLs already pass the CSP.                                                                                                                                                   |
| D10 | **The practice overlay is an in-window compact mode** (timer and current prompt) driven by `overlay-store`. It's toggled from the workspace. It isn't a separate always-on-top window, and it isn't hidden from screen capture.                                                                                                                                                                                                                             | It reuses the existing preferences. sisappInt is a preparation tool, so the overlay supports mock interviews. It isn't meant to be hidden during real ones.                                                                                                    |
| D11 | **No streaming in phase 4.** Add `assistant:cancel`: `send` takes a client-generated `requestId`, and main keeps an `AbortController` per id.                                                                                                                                                                                                                                                                                                               | `invoke` is request/response. Streaming would need a new push channel in the preload, which is a separate design. Cancel covers the real pain point.                                                                                                           |
| D12 | **No new dependencies.** No Mermaid, editor component or speech library. The code editor is the existing `Textarea` in mono font with a `CodeBlock` preview. Diagrams are text components.                                                                                                                                                                                                                                                                  | Matches the constraint. Each one can be revisited on its own later.                                                                                                                                                                                            |
| D13 | **Voice is out of scope** for the Phone Screen Simulator. It stays text-based with interview pacing.                                                                                                                                                                                                                                                                                                                                                        | The microphone is denied by policy, and speech-to-text would need a new dependency or a paid service.                                                                                                                                                          |

---

## 4. Shared foundation (milestone M1)

Every module milestone depends on this.

### 4.1 Requirements

- **F1. Session-aware assistant.** For a conversation linked to a session, every turn includes a
  context block built by `buildPracticeContext(session, problem?)` (new, in
  `src/main/assistant/practice-context.ts`):
  - coding: title, difficulty, language, statement, starter code, current `approachNotes` and
    `code`. **Never `solution`.**
  - behavioral: the current question and competency.
  - system-design: the design prompt and the current structured notes, summarized.
  - phone-screen: role, company, format, target length and minutes elapsed.
  - The text is capped (for example 8,000 characters), and the session's own data is truncated
    first.
- **F2. Structured completion** (D3, D4) with one repair retry.
- **F3. `feedback:generate`.** It loads the session, its conversations (full transcript up to a
  character budget, newest first, not the 20-message chat window) and its details. It asks for the
  module's rubric (`feedbackDetailsSchema` for the session's kind), validates the answer and stores
  it with `source = 'ai'`.
- **F4. Feedback UI.** `features/feedback/feedback-queries.ts` (list, create, delete, generate),
  `FeedbackCard` (overall score, rubric bars, strengths, improvements, provenance) and
  `SelfAssessmentDialog` (React Hook Form + `createFeedbackInputSchema`).
- **F5. Practice session page** `/practice/:sessionId`: title, status, duration; a module-specific
  details panel (a slot filled by each module milestone); the session's conversations (reused
  `ConversationList`); feedback; actions for Generate feedback, Self-assess, Resume, End and Delete.
  `PracticeSessionList` gets an Open action, and the top-bar pill title links to the page.
- **F6. End-session flow.** Ending a session from the pill or the page opens a small dialog:
  "Generate feedback", "Self-assess" or "Skip". The dialog then goes to the session page.
- **F7. Cancel** (D11). A Stop button replaces Send while a reply is pending.

### 4.2 Acceptance criteria

- A message in a coding session linked to a problem gets an answer that refers to that problem on
  turn 5 as well as turn 1. A harness test checks the provider request contains the statement and
  **does not contain the solution**.
- `feedback:generate` on a session with conversations stores one row with `source = 'ai'`,
  `kind` equal to the session's kind and a valid rubric. With a provider that has no structured
  output support it fails with `PROVIDER_ERROR` and a clear message. A malformed model reply is
  retried once and then reported, and nothing is written.
- The session page shows details, conversations and feedback, and survives the session being
  deleted from History (it shows not-found).
- Ending a session always offers feedback. Choosing Skip leaves no feedback row.
- Stop cancels the child process. The composer gets its text back and nothing is persisted.
- Old JSON in `details` (phase 3 shape) still reads correctly (tested).

---

## 5. Module requirements and acceptance criteria

### 5.1 Behavioral Interviews (M2)

**Requirements**

- **Question source:** a static bank in `src/shared/contracts/behavioral-questions.ts` (about 40
  questions tagged with `BEHAVIORAL_COMPETENCIES`) plus "Ask the assistant for one" (a chat
  starter). No database table.
- **Workspace** (`features/behavioral/components/`): pick a competency → pick or shuffle a
  question → a STAR editor with four textareas and an answer timer → **Save answer**, which
  appends to `details.answers` through the existing `interviews:update`.
- **Per-answer review:** `interviews:review-answer {interviewSessionId, answerIndex, providerId}`
  → `EvaluationService` → writes `answers[i].review = { scores, summary, missing[],
strongerVersion, providerId, model, reviewedAt }` and returns the updated session.
- **Self-scores:** the existing `answers[i].scores`, edited inline.
- **Session feedback** (F3) uses the `behavioral` rubric, averaged across answers.

**Schema changes:** `behavioralAnswerSchema` gains `review: …nullable().default(null)`.

**Acceptance criteria**

- A user can answer 3 questions in one session. Each is saved, reloads after an app restart and
  appears on the session page.
- Review stores per-part scores from 1 to 5 and a stronger version. Reviewing again replaces it.
  Echo disables the button with an explanation.
- Answering without an active session starts one (behavioral module) first.
- Answers longer than the schema limit are rejected inline by the form, not by an IPC error toast.

### 5.2 Coding Assistant (M3)

**Requirements**

- **Workspace** for the active coding session: the problem statement (from the linked problem or
  pasted), language, an `approachNotes` textarea and a **solution editor** (mono `Textarea`, tab
  inserts spaces, `CodeBlock` preview). Everything autosaves to `details` with a debounced
  `interviews:update`.
- **Hint ladder:** buttons "Nudge", "Hint" and "Show approach" send fixed, escalating requests
  through `assistant:send`. `details.hintsUsed` is incremented and shown in feedback.
- **"Review my solution"** sends the current code through chat, with the context from F1.
- **Save problem from chat:** a message action "Save as problem" calls
  `problems:draft {text, providerId}` → prefills `ProblemFormDialog` → existing `problems:create`.
  Also "Generate a problem" (difficulty, topic, language) through the same channel.
- **When the session ends:** if it's linked to a problem whose status is `todo`, offer to mark it
  `attempted` or `solved` (existing `problems:update`).
- **Feedback:** the `coding` rubric (correctness, complexity, code quality, communication), with
  hints used as input.

**Schema changes:** coding details gain `code: string.default('')` and
`hintsUsed: int.default(0)`.

**Acceptance criteria**

- Code and notes typed in the workspace survive navigation and an app restart.
- The assistant's review refers to the code in the editor without it being pasted into chat.
- "Save as problem" opens the existing dialog prefilled. A duplicate title shows the existing
  `CONFLICT` field error.
- No code path sends `coding_problems.solution` to the provider (tested).

### 5.3 System Design (M4)

**Requirements**

- **Prompt picker:** a static list of classic prompts (URL shortener, chat, feed, rate limiter…) or
  a custom one. The choice sets `details.design.prompt`.
- **Structured notes editor** for `systemDesignSessionSchema`: functional and non-functional
  requirement lists, estimates (DAU, peak RPS, storage) with a computed back-of-envelope helper,
  components (name and responsibility), trade-offs. It autosaves.
- **Phase guide:** a stepper over requirements → estimates → high-level design → deep dive →
  trade-offs, with a suggested time split. `details.phase` is stored. "Ask the interviewer for
  this phase" sends a phase-specific request.
- **"Critique my design"** goes through chat. F1 serializes the notes as Markdown into the context.
- **Feedback:** the `system-design` rubric.

**Schema changes:** system-design details gain `phase: enum.default('requirements')`.

**Acceptance criteria**

- A full design is entered, survives a restart and appears read-only on the session page.
- The interviewer's follow-up questions refer to the user's actual components and estimates.
- Estimate inputs reject negative or non-integer values inline (existing schema).

### 5.4 Phone Screen Simulator (M5)

**Requirements**

- **Setup dialog before starting:** role, company (optional), format (`recruiter` | `technical` |
  `mixed`), seniority and target length (10, 15, 20 or 30 min). Stored in `details`. The session
  is created with them through the existing `interviews:create`.
- **Interviewer persona:** the module prompt plus the F1 context (setup and elapsed minutes). The
  first turn is sent automatically: "Start the screen", so the interviewer opens.
- **Time awareness:** the workspace shows time remaining against the target. At about 80% of the
  target the context tells the interviewer to start wrapping up. **Wrap up now** asks for the
  closing summary.
- **Practice overlay (D10):** a compact in-window view with the timer and the interviewer's latest
  question. It uses the `overlay-store` preferences and is toggled from the workspace.
- **When it ends:** F6, with the `phone-screen` rubric.

**Schema changes:** phone-screen details gain `format`, `seniority` and `targetMinutes`, all with
defaults.

**Acceptance criteria**

- Starting a screen opens the assistant with the interviewer's first question, with no typing.
- The interviewer asks one question at a time and wraps up near the target length.
- The overlay respects the saved position, opacity, font scale, timer and compact settings.
  Turning it off restores the normal layout.
- Feedback contains clarity and fundamentals scores.

### 5.5 Screen Analyzer (M6)

**Requirements**

- **Image input**, in order of delivery:
  1. paste (`Ctrl+V`), drag and drop, or file picker in the Screen Analyzer composer;
  2. **Capture:** `capture:list-sources` (windows and screens with thumbnails, main
     `desktopCapturer`) → `capture:grab {sourceId}` → a crop step when `source = 'region'`.
- **Preprocessing in the renderer:** scale to `maxWidth`, encode as PNG or JPEG at `jpegQuality`.
  Hard caps: 3 images per message and 5 MB each.
- **Confirmation:** when `confirmBeforeSending` is on, a preview with Send and Discard. Nothing
  leaves the machine before that.
- **Provider:** `aiMessageSchema` gains optional `images[]`. `ClaudeCodeProvider` switches to
  `--input-format stream-json` with image content blocks **only when images are present**. Echo
  replies with the image count.
- **History:** `keepInHistory` on → migration 5 `message_attachments`, and `attachments:get {id}`
  returns a `data:` URL for the transcript view. Off → the message stores `[image not kept]`.
- **macOS:** check the Screen Recording permission state and show how to grant it.

**Acceptance criteria**

- A pasted screenshot of a problem statement gets a breakdown into inputs, constraints, edge cases
  and a plan.
- With confirmation on, cancelling the preview sends nothing (a harness test checks the provider
  isn't called).
- With `keepInHistory` off, no image bytes exist in SQLite or on disk after sending. With it on,
  deleting the conversation removes the attachments (cascade).
- Oversized or unsupported images are rejected in the renderer with an inline message.

---

## 6. Change inventory

### 6.1 Database

| Migration | Name                  | Contents                                                                                                                                                                                                      | Milestone |
| --------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 4         | `feedback_provenance` | `ALTER TABLE interview_feedback ADD COLUMN source TEXT NOT NULL DEFAULT 'self' CHECK (source IN ('self','ai'))`, `ADD COLUMN provider_id TEXT`, `ADD COLUMN model TEXT`                                       | M1        |
| 5         | `message_attachments` | `message_attachments (id PK, message_id FK → messages ON DELETE CASCADE, mime_type CHECK IN ('image/png','image/jpeg'), width, height, byte_size, data BLOB, created_at) STRICT` and an index on `message_id` | M6        |

No new tables for modules. Their data lives in `details` (D7). Update `docs/DATABASE.md` in the
same milestone as each migration.

### 6.2 Shared schemas (`src/shared/contracts/`)

| File                       | Change                                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `interview-sessions.ts`    | Defaulted fields: behavioral `review`, coding `code` and `hintsUsed`, system-design `phase`, phone-screen `format`, `seniority`, `targetMinutes` |
| `feedback.ts`              | `source`, `providerId`, `model` on `interviewFeedbackSchema`; `generateFeedbackInputSchema`                                                      |
| `ai.ts`                    | `capabilities` on the descriptor; optional `images[]` on `aiMessageSchema`; `aiImageSchema`                                                      |
| `conversations.ts`         | `requestId` and `images[]` on `sendMessageInputSchema`; `attachments[]` on `chatMessageSchema`                                                   |
| `coding-problems.ts`       | `draftProblemInputSchema` (text, or a spec with difficulty, topics and language) → output `codingProblemFieldsSchema`                            |
| `behavioral-questions.ts`  | **New:** static bank                                                                                                                             |
| `system-design-prompts.ts` | **New:** static prompt list                                                                                                                      |
| `capture.ts`               | **New:** capture source and grab result                                                                                                          |

### 6.3 IPC channels (new)

| Channel                    | Input → output                                                         | Milestone |
| -------------------------- | ---------------------------------------------------------------------- | --------- |
| `feedback:generate`        | `{ interviewSessionId, providerId }` → `InterviewFeedback`             | M1        |
| `assistant:cancel`         | `{ requestId }` → `{ cancelled: boolean }`                             | M1        |
| `interviews:review-answer` | `{ interviewSessionId, answerIndex, providerId }` → `InterviewSession` | M2        |
| `problems:draft`           | `draftProblemInputSchema` → `CodingProblemFields`                      | M3        |
| `capture:list-sources`     | `undefined` → `CaptureSource[]`                                        | M6        |
| `capture:grab`             | `{ sourceId }` → `{ dataUrl, width, height }`                          | M6        |
| `attachments:get`          | `{ id }` → `{ mimeType, dataUrl }`                                     | M6        |

The existing channels are reused as they are: `interviews:create/update` for every module's
details, `problems:create/update` for drafts and status changes, `feedback:create` for
self-assessment, and `assistant:send`, extended additively.

### 6.4 Main process

| Item                                    | Kind                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| `ai/resolve-completion-target.ts`       | New. Extracted from `AssistantService.send` (D5)                                           |
| `ai/structured.ts`                      | New. `completeStructured()` (D3)                                                           |
| `assistant/practice-context.ts`         | New. `buildPracticeContext()` (F1)                                                         |
| `assistant/evaluation-prompts.ts`       | New. Rubric prompts per kind, answer review, problem draft                                 |
| `assistant/evaluation-service.ts`       | New. Feedback, review and draft                                                            |
| `assistant/assistant-service.ts`        | Changed. Session context, `requestId`/abort registry, images pass-through                  |
| `ai/providers/claude-code-provider.ts`  | Changed. `capabilities`, `--json-schema`, `--input-format stream-json` when images present |
| `ai/providers/echo-provider.ts`         | Changed. `capabilities` (no structured output), image count                                |
| `database/repositories/conversations-…` | Changed. `sessionOf(conversationId)`, `transcriptForSession(id, charBudget)`, attachments  |
| `database/repositories/feedback-…`      | Changed. Provenance columns                                                                |
| `database/repositories/attachments-…`   | New (M6)                                                                                   |
| `desktop/capture.ts`                    | New (M6). `desktopCapturer` wrapper, macOS permission status                               |
| `test/fake-provider.ts`                 | New. Scripted replies (text, JSON, malformed JSON, delay for cancel)                       |

### 6.5 Renderer

| Area                                                             | New                                                                                                                                                                                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `features/feedback/`                                             | `feedback-queries.ts`, `feedback-card.tsx`, `rubric-scores.tsx`, `self-assessment-dialog.tsx`, `generate-feedback-button.tsx`                                                               |
| `features/interviews/`                                           | `end-session-dialog.tsx`, `use-session-details.ts` (debounced autosave over `useUpdateInterviewSession`), `practice-overlay.tsx`                                                            |
| `pages/practice-session-page.tsx` + route `/practice/:sessionId` | Session page (F5)                                                                                                                                                                           |
| `features/behavioral/`                                           | `question-picker.tsx`, `star-answer-editor.tsx`, `answer-review.tsx`, `behavioral-workspace.tsx`                                                                                            |
| `features/coding/`                                               | `coding-workspace.tsx`, `solution-editor.tsx`, `hint-ladder.tsx`; "Save as problem" action on `ChatMessage` (an optional actions slot)                                                      |
| `features/system-design/`                                        | `prompt-picker.tsx`, `design-notes-editor.tsx`, `estimates-helper.tsx`, `phase-stepper.tsx`                                                                                                 |
| `features/phone-screen/`                                         | `screen-setup-dialog.tsx`, `time-budget.tsx`, `phone-screen-workspace.tsx`                                                                                                                  |
| `features/screen-analyzer/`                                      | `image-attach.tsx` (paste, drop, file), `capture-dialog.tsx`, `crop-step.tsx`, `image-preview.tsx`, `lib/image.ts` (scale and encode, pure)                                                 |
| Existing, extended                                               | `ModulePage` (a `workspace` slot shown while a session of that module is active), `AssistantPanel` (Stop, attachments, message actions), `query-keys.ts` (feedback in use, capture sources) |

State placement follows `docs/STATE.md`: records in TanStack Query; unsaved editor text and the
selected question or phase in `interview-session-store` (a new `workspaceDraftByModule`, persisted
with a schema); overlay visibility in `ui-store`.

---

## 7. Dependencies and order

```
P1–P3 preconditions
   │
   ▼
M1 Foundation ── F1 session context ─┬─ F2 structured output (+ spike S1)
   │                                 ├─ F3 feedback:generate ─ F4 feedback UI ─ F5 session page ─ F6 end flow
   │                                 └─ F7 cancel
   ├──────────────┬──────────────┬──────────────┐
   ▼              ▼              ▼              ▼
M2 Behavioral  M3 Coding     M4 System      M5 Phone screen (+ overlay)
(review uses   (draft uses    design
 F2)            F2, D8)
                                                │
M6 Screen Analyzer: needs F1 + spike S2 (images through the CLI); independent of M2–M5
```

**Recommended sequence: M1 → M2 → M3 → M4 → M5 → M6.**

- M2 goes first among the modules. Its data model is already complete (`answers[]`), and it tests
  the whole structured-review pipeline on small inputs.
- M3 adds the second structured call (drafts) and the debounced-autosave pattern that M4 and M5
  reuse.
- M5 depends on the autosave pattern and adds the overlay.
- M6 is last and can be dropped from the phase. It's the only milestone with an unverified
  provider capability and a new migration with binary data.

**Spikes before committing to a design:**

| Spike | Question                                                                                                                                                       | If it fails                                                              |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| S1    | Does `claude -p --json-schema … --tools "" --output-format json` return the validated object, and which field holds it? Does it work on both Sonnet and Haiku? | Use the fenced-JSON fallback in D3 only.                                 |
| S2    | Does `--input-format stream-json` accept base64 image blocks with tools disabled, and how large can they be?                                                   | Screen Analyzer stays text-only, plus OCR-free guidance. M6 is deferred. |

---

## 8. Risks

| #   | Risk                                                                                                                                                                                                                                                                                                                                                                                                               | Mitigation                                                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Phase 3 is uncommitted, so phase 4 diffs would be unreadable.                                                                                                                                                                                                                                                                                                                                                      | P1.                                                                                                                                                                               |
| R2  | **Window chrome.** A frameless window with no custom controls can't be minimized, maximized or closed from the UI. `skipTaskbar` hides it from the taskbar and Alt-Tab. Transparent frameless windows can't be resized on Windows. With all of `#root` as a drag region, the OS swallows clicks on anything not explicitly `no-drag`: transcript text selection, scrollbars, and the editors' list rows and cards. | Before M1, either go back to the native frame, or keep the frameless window with window controls in the top bar, restrict the drag region to the top bar, and drop `skipTaskbar`. |
| R3  | **Silent data reset.** `details` uses `strictObject`, and `json()` returns the default when parsing fails. A required new field, or a row written by a newer build, would reset a session's work.                                                                                                                                                                                                                  | D7, plus a test per module that reads phase 3-shaped JSON. Never rename or remove a field without a migration.                                                                    |
| R4  | Structured output reliability: invalid JSON or scores out of range.                                                                                                                                                                                                                                                                                                                                                | D3 validation, one repair retry, then `PROVIDER_ERROR`. Never write partial results.                                                                                              |
| R5  | Latency and cost. Each `claude -p` call is a cold start plus a full reply with no streaming. Feedback over long transcripts is slow and uses plan quota.                                                                                                                                                                                                                                                           | AI actions only run on an explicit click, never automatically. A character budget for transcripts. Cancel (F7). Haiku can be chosen for reviews.                                  |
| R6  | Solution leakage in coding practice.                                                                                                                                                                                                                                                                                                                                                                               | `buildPracticeContext` takes an explicit allow-list of fields. A test asserts `solution` never reaches the provider.                                                              |
| R7  | Prompt injection from pasted text or screenshots.                                                                                                                                                                                                                                                                                                                                                                  | Already limited: no tools and no MCP. Context goes in tagged user-turn blocks (D2). Model output is only ever stored as text or validated data.                                   |
| R8  | Image payloads over IPC: big strings, slow Zod parsing.                                                                                                                                                                                                                                                                                                                                                            | Scale and cap in the renderer, enforce limits again in the Zod input, at most 3 images.                                                                                           |
| R9  | Many system prompt files pile up in the workdir.                                                                                                                                                                                                                                                                                                                                                                   | D2 keeps system prompts static (6 files total).                                                                                                                                   |
| R10 | The renderer has no tests. Vitest runs in the Node environment.                                                                                                                                                                                                                                                                                                                                                    | Keep logic in pure modules (`practice-context`, `lib/image.ts` size math, question shuffling, estimate math) and test those. UI is checked manually with `pnpm dev` and Echo.     |
| R11 | Overlay and capture could drift into "use during real interviews" features: hidden from screen share, click-through, always on top.                                                                                                                                                                                                                                                                                | D10 is a stated non-goal. Captures stay user-initiated with a preview, as `screen-capture.ts` already documents.                                                                  |

---

## 9. Out of scope for phase 4

- Token streaming (new push IPC channel and preload change).
- Voice in the phone screen (speech-to-text and text-to-speech).
- Running or testing user code (sandboxed runtimes).
- Diagram rendering and drawing canvases for system design.
- Additional AI providers or API keys.
- Cloud sync and export.

---

## 10. Definition of done for the phase

- All acceptance criteria above pass. `pnpm check` is green.
- Every new channel has harness tests: happy path, validation error, not found and provider error,
  using `FakeProvider`. There's a cancel test.
- Migrations 4 and 5 have upgrade tests from v3 and v4 databases with data.
- `README.md` (routes, usage), `docs/DATABASE.md` and `docs/STATE.md` are updated in the milestone
  that changes them.
- No new runtime dependencies.
