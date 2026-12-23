# Database schema

Local SQLite file `sisappInt.db` in Electron's `userData` folder, opened by the main
process with Node's built-in `node:sqlite`. The renderer never touches it: every read and write
goes through a validated IPC channel and a repository in `src/main/database/repositories/`.

- **Pragmas:** `journal_mode = WAL`, `foreign_keys = ON`, `busy_timeout = 5000`.
- **Tables are `STRICT`**, so a wrong column type is an error rather than a silent coercion.
- **Ids** are UUID v4 strings; **timestamps** are ISO-8601 UTC strings (`2026-11-18T16:11:33.496Z`),
  which sort correctly as text.
- **JSON columns** (`details`, `strengths`, `improvements`, settings values) have a `json_valid()`
  check, and every read parses them with the matching Zod schema. Invalid or outdated JSON falls
  back to a default and never crashes the app.

## Diagram

```mermaid
erDiagram
    settings {
        TEXT key PK
        TEXT value "JSON"
        TEXT updated_at
    }
    ai_provider_configs {
        TEXT provider_id PK
        TEXT model "NULL = provider default"
        INTEGER timeout_seconds "10..600"
        INTEGER enabled "0/1"
        TEXT updated_at
    }
    conversations {
        TEXT id PK
        TEXT module
        TEXT title
        TEXT interview_session_id FK "nullable"
        TEXT created_at
        TEXT updated_at
    }
    messages {
        TEXT id PK
        TEXT conversation_id FK
        TEXT role "user | assistant"
        TEXT content
        TEXT provider_id
        TEXT model
        INTEGER duration_ms
        TEXT created_at
    }
    interview_sessions {
        TEXT id PK
        TEXT module
        TEXT title
        TEXT status "active | completed | abandoned"
        TEXT coding_problem_id FK "nullable"
        TEXT details "JSON, per module"
        TEXT started_at
        TEXT ended_at
    }
    interview_feedback {
        TEXT id PK
        TEXT interview_session_id FK
        TEXT kind
        INTEGER overall_score "1..5"
        TEXT summary
        TEXT strengths "JSON array"
        TEXT improvements "JSON array"
        TEXT details "JSON rubric"
    }
    coding_problems {
        TEXT id PK
        TEXT title "unique, case-insensitive"
        TEXT difficulty "easy | medium | hard"
        TEXT status "todo | attempted | solved"
        TEXT language
        TEXT statement
        INTEGER favorite "0/1"
        TEXT last_attempted_at
    }
    coding_problem_topics {
        TEXT problem_id PK, FK
        TEXT topic PK
    }

    conversations ||--o{ messages : "CASCADE"
    interview_sessions |o--o{ conversations : "SET NULL"
    interview_sessions ||--o{ interview_feedback : "CASCADE"
    coding_problems |o--o{ interview_sessions : "SET NULL"
    coding_problems ||--o{ coding_problem_topics : "CASCADE"
```

## Tables

| Table                   | Holds                                        | Notes                                                                                       |
| ----------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `settings`              | User settings, one row per top-level key     | Keys: `displayName`, `theme`, `screenCapture` (object). Unknown keys are ignored on read.   |
| `ai_provider_configs`   | Per-provider options                         | A provider without a row uses defaults (`model = NULL`, 180 s, enabled).                    |
| `conversations`         | Assistant chats (Interview History)          | Keep their `module` even if continued from another page.                                    |
| `messages`              | Chat turns                                   | A user message and its reply are inserted in one transaction, only after the reply arrives. |
| `interview_sessions`    | Timed practice sessions                      | At most one `active` at a time: starting one completes the previous. `details` per module.  |
| `interview_feedback`    | Scored feedback for a practice session       | `kind` is always `details.kind`, so the two can't disagree.                                 |
| `coding_problems`       | The user's saved problem bank                | `last_attempted_at` is set when the status moves out of `todo`.                             |
| `coding_problem_topics` | Topics per problem (many-to-many style tags) | `WITHOUT ROWID`, primary key `(problem_id, topic)`; topics are lowercase.                   |

### `interview_sessions.details` by module

Validated by `interviewDetailsSchema` (a discriminated union on `kind`); the repository rejects a
`kind` that doesn't belong to the session's module.

| Module                       | `kind`          | Content                                                                                 |
| ---------------------------- | --------------- | --------------------------------------------------------------------------------------- |
| `coding`                     | `coding`        | `language`, `approachNotes`                                                             |
| `behavioral`                 | `behavioral`    | `answers[]`: STAR answers (`behavioralAnswerSchema`), optionally self-scored 1–5        |
| `system-design`              | `system-design` | `design`: requirements, estimates, components, trade-offs (`systemDesignSessionSchema`) |
| `phone-screen`               | `phone-screen`  | `role`, `company`                                                                       |
| `screen-analyzer`, `general` | `notes`         | `notes`                                                                                 |

## Relationships and delete behavior

| When you delete…   | …this happens                                                                         |
| ------------------ | ------------------------------------------------------------------------------------- |
| a conversation     | its messages are deleted (`CASCADE`)                                                  |
| a practice session | its feedback is deleted (`CASCADE`); its conversations stay, unlinked (`SET NULL`)    |
| a coding problem   | its topics are deleted (`CASCADE`); sessions that used it stay, unlinked (`SET NULL`) |

## Indexes

| Index                                                               | Serves                                          |
| ------------------------------------------------------------------- | ----------------------------------------------- |
| `messages_conversation_idx (conversation_id, created_at)`           | Loading a transcript in order                   |
| `conversations_updated_idx (updated_at DESC)`                       | History, most recent first                      |
| `conversations_module_idx (module, updated_at DESC)`                | A module's conversations                        |
| `conversations_interview_idx (interview_session_id)`                | Conversations of a practice session; FK lookups |
| `interview_sessions_module_idx (module, started_at DESC)`           | A module's practice sessions                    |
| `interview_sessions_started_idx (started_at DESC)`                  | Recent practice sessions                        |
| `interview_sessions_active_idx (status) WHERE status = 'active'`    | Partial index: "the" running session            |
| `interview_sessions_problem_idx (coding_problem_id)`                | Session count per problem; FK `SET NULL`        |
| `interview_feedback_session_idx (interview_session_id, created_at)` | Feedback of a session; FK `CASCADE`             |
| `coding_problems_title_uq (title COLLATE NOCASE)`                   | Unique titles ("Two Sum" = "two sum")           |
| `coding_problems_status_idx (status, updated_at DESC)`              | Status filter                                   |
| `coding_problems_difficulty_idx (difficulty)`                       | Difficulty filter                               |
| `coding_problem_topics_topic_idx (topic)`                           | Topic filter                                    |

## Migrations

`src/main/database/migrations.ts`, tracked with `PRAGMA user_version`, append-only.

| Version | Name                           | What it does                                                                                                                                                        |
| ------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1       | `create_settings`              | `settings`                                                                                                                                                          |
| 2       | `create_sessions_and_messages` | Assistant chats and messages                                                                                                                                        |
| 3       | `interview_domain`             | Renames chats to `conversations`, adds providers config, problems, topics, practice sessions and feedback; moves the stored Claude model into `ai_provider_configs` |

Each migration runs in its own transaction and must leave `PRAGMA foreign_key_check` empty, or it
rolls back. Opening a database from a newer app version is refused with a clear message.

## Error handling

Repositories throw; `src/main/ipc/error-mapping.ts` turns errors into safe IPC codes. Nothing
SQLite-specific reaches the UI.

| Cause                              | IPC code           | Renderer behavior                           |
| ---------------------------------- | ------------------ | ------------------------------------------- |
| Invalid payload (Zod)              | `VALIDATION_ERROR` | Field errors / inline message, no retry     |
| Record missing (`NotFoundError`)   | `NOT_FOUND`        | "Not found" state, cache entry dropped      |
| `UNIQUE` constraint                | `CONFLICT`         | Shown on the field (e.g. duplicate title)   |
| `FOREIGN KEY` / `CHECK` constraint | `VALIDATION_ERROR` | Inline message                              |
| `SQLITE_BUSY` / `SQLITE_LOCKED`    | `DATABASE_BUSY`    | Queries and mutations retried automatically |
| Any other SQLite error             | `DATABASE_ERROR`   | Logged in main; toast in the renderer       |

## Not blocking the renderer

The renderer only awaits `ipcRenderer.invoke` promises, so it never blocks on the database.
Queries run synchronously in the main process. They are indexed point lookups or bounded lists
(`LIMIT`, at most 200 rows) that take well under a millisecond. Slow work, like the AI reply, runs
in a child process and is awaited asynchronously. If a future feature needs heavy queries
(full-text search over thousands of transcripts), move the database into an Electron
`utilityProcess` behind the same repository interfaces.

## Tests

`pnpm test` runs `src/main/**/*.test.ts` against an in-memory database with every migration
applied. Calls go through the real contracts and handlers (`src/main/test/test-harness.ts`):

- create, read, update and delete for every table;
- filters, cascades and `SET NULL` unlinking;
- duplicate titles reported as `CONFLICT` and missing references as `VALIDATION_ERROR`;
- the v2 → v3 data migration and the newer-schema guard.
