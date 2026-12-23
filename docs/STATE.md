# State management

One rule decides where state lives:

| Kind of state                                                     | Lives in                  | Why                                                                                         |
| ----------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------- |
| Records from the main process (anything in SQLite)                | **TanStack Query** cache  | It caches, refetches, invalidates and tracks loading and errors. Never copied into Zustand. |
| Client-only state (layout, selection, drafts, device preferences) | **Zustand** stores        | Synchronous and global; persisted to `localStorage` where useful.                           |
| Form state while editing                                          | **React Hook Form** + Zod | Validated with the same schemas the main process uses.                                      |

Zustand stores hold **ids, not records**. The interview-session store keeps
`activeInterviewSessionId`; the session itself comes from `useInterviewSession(id)`.

## Zustand stores (`src/renderer/stores/`)

| Store                     | State                                                                                              | Persisted      |
| ------------------------- | -------------------------------------------------------------------------------------------------- | -------------- |
| `app-preferences-store`   | Application settings for this device: code font size, line numbers, send with Enter, reduce motion | yes            |
| `ui-store`                | Sidebar collapsed, assistant panel open, composer focus requests                                   | sidebar, panel |
| `interview-session-store` | Current practice session id, open conversation per module, unsent drafts per module                | yes            |
| `overlay-store`           | Practice overlay layout: position, opacity, text size, timer, compact                              | yes            |
| `ai-provider-store`       | Selected AI provider id (sent with every assistant request)                                        | yes            |
| `lib/toast.ts`            | Ephemeral notifications                                                                            | no             |

Settings the main process needs (display name, theme, screen-capture preferences) are server state
in SQLite, read with `useSettings()`. They are not duplicated in a store.

Every persisted store goes through `persistWithSchema()` (`stores/persist.ts`):

- Storage access is wrapped in try/catch, so a blocked or full `localStorage` doesn't break anything.
- On load, the stored state is validated with a Zod schema. Corrupt or outdated data falls back to
  the defaults instead of crashing (this is tested).

Cross-store actions are plain functions in `features/assistant/assistant-actions.ts`, for example
`openAssistantWithDraft(module, text)`.

## TanStack Query (`src/renderer/lib/`)

**`query-client.ts`**

- `networkMode: 'always'`: IPC is local, so queries never pause when the OS reports being offline.
- **Retry policy:** queries retry up to 2 times with exponential backoff, but only for
  `DATABASE_BUSY` and `INTERNAL_ERROR`. Validation, not-found, conflict and provider errors fail
  at once. Mutations retry only on `DATABASE_BUSY`.
- **Error handling:**
  - A failed **background** refetch (data already on screen) shows a toast.
  - A first-load failure is rendered inline by the screen with `ErrorState` and a retry button.
  - A failed mutation shows a toast unless its `meta.errorMessage` is `false`, which means the
    component shows the error itself (forms, the chat composer).
- **Declarative cache invalidation:** each mutation lists what it makes stale in
  `meta.invalidates`, and the `MutationCache` invalidates those keys when it settles.

**`query-keys.ts`**: every key in one place. Each domain has an `all` root (`['problems']`) so one
key invalidates its lists and details. `invalidationGroups` says what each kind of change touches.
For example, problem changes also invalidate practice sessions and stats, because those show
counts.

**Patterns used:**

| Pattern                               | Where                                                                                     |
| ------------------------------------- | ----------------------------------------------------------------------------------------- |
| Optimistic update + rollback          | `useUpdateSettings` (theme applies instantly), `useQuickUpdateProblem` (favorite, status) |
| `placeholderData: previous`           | Problem list keeps old rows (dimmed) while a new filter loads                             |
| `setQueryData` from a mutation result | Settings, practice session updates                                                        |
| `removeQueries` after delete          | Conversations, problems, sessions (no refetch of a deleted record)                        |
| Dependent queries (`enabled`)         | Conversation and session details only run with an id                                      |

**Loading and error states:** `LoadingIndicator` (`skeleton` for content, `dots` for the assistant,
`spinner` for actions), `ErrorState` (`inline` or `block`, with retry), `EmptyState`.

## Zod schemas (`src/shared/contracts/`)

Shared by both processes. The main process validates every IPC payload and response with them,
and the renderer uses them as React Hook Form resolvers.

| Schema file             | Covers                                                                                       |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `settings.ts`           | User settings (`appSettingsSchema`), partial updates                                         |
| `app-preferences.ts`    | Renderer-only application settings                                                           |
| `ai.ts`                 | Provider descriptors, provider configuration (`aiProviderConfigSchema`)                      |
| `conversations.ts`      | Conversations, messages, sending, usage stats                                                |
| `interview-sessions.ts` | Practice sessions, per-module details, `behavioralAnswerSchema`, `systemDesignSessionSchema` |
| `coding-problems.ts`    | Saved problems, topics, filters                                                              |
| `feedback.ts`           | Interview feedback and rubric scores                                                         |
| `screen-capture.ts`     | Screen capture preferences                                                                   |
| `overlay.ts`            | Practice overlay preferences                                                                 |
| `common.ts`             | Ids, timestamps, scores, text and list helpers                                               |

## React Hook Form + Zod

| Form                        | Schema                                                   | Writes to                   |
| --------------------------- | -------------------------------------------------------- | --------------------------- |
| Profile and appearance      | `appSettingsSchema.pick(...)`                            | SQLite (`settings:update`)  |
| Screen Analyzer capture     | `screenCapturePreferencesSchema` (nested object)         | SQLite                      |
| Provider settings           | `aiProviderConfigSchema.pick(...)`                       | SQLite (`ai:update-config`) |
| Save / edit coding problem  | `codingProblemFieldsSchema` extended for the form fields | SQLite (`problems:*`)       |
| Rename conversation         | `renameConversationInputSchema.pick(...)`                | SQLite                      |
| Editor and chat preferences | `appPreferencesSchema`                                   | `app-preferences-store`     |
| Practice overlay            | `overlayPreferencesSchema`                               | `overlay-store`             |

Server errors come back as typed codes and map to fields. For example, `CONFLICT` on a problem
becomes "You already saved a problem with this title." under the title field.
