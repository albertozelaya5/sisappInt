# sisappInt

Desktop workspace for technical interview preparation: coding practice, behavioral coaching,
system design analysis, phone screen simulations, screen analysis, real-time voice, analytics.

> **Status: phases 3–11.** On top of the UI shell and the Claude Code assistant, the app has the
> full data layer, all five practice modules, the Voice Assistant, a multi-provider AI system
> (OpenAI, Anthropic, Gemini, OpenRouter, Ollama, Claude Code, Echo), a personal knowledge bank
> and a dashboard with practice analytics.
>
> See [docs/DATABASE.md](docs/DATABASE.md), [docs/STATE.md](docs/STATE.md) and
> [docs/MASTER-ROADMAP.md](docs/MASTER-ROADMAP.md).

## Using the app

1. Install [Claude Code](https://claude.com/claude-code) and sign in once (`claude` in a terminal).
   sisappInt uses it with your Claude subscription. There's no API key and no extra cost.
2. `pnpm dev`, then pick a module in the sidebar (e.g. **Coding Assistant**).
3. Click a starter prompt (or **New conversation**). The assistant panel opens with the prompt
   ready to edit; press **Enter** to send.
4. **Start practice session** on a module page to time a session. Conversations started while it
   runs are grouped under it; end it from the pill in the top bar.
5. In the Coding Assistant, **Add problem** saves problems to your bank. Track their status, mark
   favorites, or practice one with the assistant.
6. **Interview History** lists conversations and practice sessions: read, continue, rename or
   delete them.
7. **Voice Assistant**: open `/voice` (sidebar) — click **Start recording**, answer questions.
   Transcription + question detection run automatically; AI answers speak back.
8. **Knowledge** tab in Interview History: save/search/favorite questions, notes and examples.

Shortcuts: `Ctrl+B` sidebar, `Ctrl+J` assistant panel, `Shift+Enter` new line.

### AI providers & Voice

| Provider      | Kind   | Notes                                                                                   |
| ------------- | ------ | --------------------------------------------------------------------------------------- |
| OpenAI        | remote | GPT-4o, GPT-4o-mini, o-series — API key + base URL stored in `ai_provider_configs`      |
| Anthropic     | remote | Claude Sonnet 4.5, 3.7, 3.5 Haiku                                                       |
| Google Gemini | remote | Gemini 2.5/2.0/1.5 via Google’s OpenAI-compatible endpoint                              |
| OpenRouter    | remote | One key to many models (OpenAI/Anthropic/Google)                                        |
| Ollama        | local  | Dynamic model discovery; install [Ollama](https://ollama.com) and `ollama pull <model>` |
| Claude Code   | remote | Your Claude subscription (existing)                                                     |
| Echo          | local  | Offline test provider                                                                   |

### Voice STT/TTS providers

| Service               | Kind   | Notes                                                                                                       |
| --------------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| Local Whisper         | local  | Spawn any whisper.cpp binary (`whisper-cli`, `main`); binary path + model file configured in Settings → AI. |
| OpenAI-compatible STT | remote | Any server exposing `POST {baseUrl}/audio/transcriptions` (e.g. Groq). API key stored in Settings → AI.     |
| espeak-ng / piper     | local  | Local TTS; binary path configurable.                                                                        |

### Troubleshooting

- `Ollama is not reachable` — start Ollama (`ollama serve`) or check the base URL in Settings → AI.
- `HTTP 401/403` — check the API key (stored in Settings → AI, main process) and the base URL.
- `The model did not return a valid structured response` — retry; if it persists, pick another model or disable the provider.
- `Microphone not available` — grant mic access in Windows settings → apps → Settings (Electron permission handler allows it; nothing else is granted).
- `Whisper binary not found` — point the settings at the binary or install [whisper.cpp](https://github.com/ggerganov/whisper.cpp) releases.

### AI provider: Claude Code

`src/main/ai/providers/claude-code-provider.ts` runs the locally installed CLI for each message:

```
claude -p --safe-mode --strict-mcp-config --tools "" --no-session-persistence \
       --output-format json --model <sonnet|haiku> --system-prompt-file <module prompt>
```

- **No tools, no MCP servers, no customizations** (CLAUDE.md, skills, hooks, plugins): it can only
  answer text. It runs in a neutral folder inside the app's `userData`.
- **Only Sonnet and Haiku are offered.** On the Pro plan the default model needs extra usage
  credits; those models are deliberately not selectable.
- Status comes from `claude auth status --json`; only the plan name reaches the UI.
- Requests count against your plan's usage limits like any Claude Code use. For personal use
  only: a distributed build would need each user's own Claude Code login or an API key.
- **Echo (offline test)** repeats your message and is handy for UI work without using the plan.

## Stack

| Concern           | Choice                                                     |
| ----------------- | ---------------------------------------------------------- |
| Desktop runtime   | Electron 45 + Electron Forge 8 (Vite plugin)               |
| UI                | React 19, TypeScript (strict), Tailwind CSS 4, shadcn/ui   |
| Routing           | React Router (hash router, works from `file://`)           |
| Client state      | Zustand (UI-only state)                                    |
| Async/server data | TanStack Query (everything that comes over IPC)            |
| Forms             | React Hook Form + Zod                                      |
| Persistence       | SQLite via Node's built-in `node:sqlite` (no native build) |
| Quality           | ESLint (typescript-eslint, type-aware) + Prettier          |

## Requirements

- Node.js 22.12+ (developed on Node 24)
- pnpm 12 (`corepack enable` picks the version pinned in `package.json`)
- Windows, macOS or Linux. No C++ toolchain is needed: SQLite comes from Electron's own Node runtime.

## Getting started

```bash
pnpm install
pnpm dev        # launches Electron with Vite HMR for the renderer
```

Open DevTools in development with `Ctrl+Shift+I` (`Cmd+Option+I` on macOS).
Main-process changes restart the app automatically; renderer changes hot-reload.

## Scripts

| Script              | What it does                                                            |
| ------------------- | ----------------------------------------------------------------------- |
| `pnpm dev`          | Development mode (`electron-forge start`). `pnpm start` is an alias.    |
| `pnpm typecheck`    | Strict `tsc` for the Node side (main/preload/shared) and the renderer   |
| `pnpm lint`         | ESLint with type information                                            |
| `pnpm lint:fix`     | ESLint autofix                                                          |
| `pnpm format`       | Prettier write (sorts Tailwind classes too)                             |
| `pnpm format:check` | Prettier check                                                          |
| `pnpm test`         | Main-process tests (Vitest) on an in-memory SQLite database             |
| `pnpm check`        | typecheck + lint + format check + tests, the pre-commit / CI gate       |
| `pnpm build`        | typecheck, then production bundles + packaged app in `out/`             |
| `pnpm make`         | typecheck, then installers (Squirrel on Windows, ZIP on macOS, deb/rpm) |

## Architecture

```
┌──────────────────────────┐   window.desktop.invoke(channel, payload)
│  Renderer (React)        │ ─────────────────────────────────────────┐
│  sandboxed, no Node      │                                          │
└──────────────────────────┘                                          ▼
                                                     ┌──────────────────────────────┐
                                                     │  Preload (contextBridge)     │
                                                     │  allow-lists channel names   │
                                                     └──────────────┬───────────────┘
                                                                    │ ipcRenderer.invoke
                                                                    ▼
┌──────────────────────────────────────────────────────────────────────────────────┐
│  Main process                                                                      │
│  register-ipc: trusted sender? → Zod-validate input → handler → Zod-validate output │
│  handlers → services: database (SQLite) · AI providers · desktop                   │
└──────────────────────────────────────────────────────────────────────────────────┘
```

Every call resolves with an envelope, `{ ok: true, data } | { ok: false, error }`. The renderer's
`invoke()` helper unwraps it and throws an `IpcClientError` on failure, so TanStack Query handles
errors in the usual way.

### Folder structure

```
src/
├── shared/                     # Imported by every process. No Node, DOM or Electron code.
│   ├── contracts/              # Zod schemas + types per domain (see docs/STATE.md)
│   └── ipc/
│       ├── channels.ts         # Channel allow-list (dependency-free, used by the preload)
│       ├── contracts.ts        # channel → { input, output } schemas; IpcInput/IpcOutput/IpcArgs types
│       ├── result.ts           # IpcResult envelope and error codes
│       └── bridge.ts           # DesktopBridge: the type of window.desktop
├── main/                       # Electron main process (Node)
│   ├── main.ts                 # Entry: app lifecycle, single-instance lock, bootstrap
│   ├── services.ts             # Wires repositories + services (no Electron; reused by tests)
│   ├── ipc/
│   │   ├── register-ipc.ts     # Typed, validated ipcMain.handle wiring + sender checks
│   │   ├── handlers.ts         # Thin adapters from channels to services
│   │   └── error-mapping.ts    # Repository/SQLite errors → safe IPC error codes
│   ├── database/
│   │   ├── database.ts         # Opens SQLite (WAL, foreign keys), runs migrations
│   │   ├── migrations.ts       # Append-only migrations tracked with PRAGMA user_version
│   │   ├── errors.ts           # NotFoundError, DatabaseError (unique, FK, check, busy)
│   │   ├── sql.ts              # Row readers, JSON columns, transactions, UPDATE builder
│   │   └── repositories/       # settings, ai-provider-configs, conversations, interview-sessions,
│   │                           #   coding-problems, feedback, stats
│   ├── test/test-harness.ts    # In-memory app + IPC-equivalent invoke() for tests
│   ├── ai/
│   │   ├── ai-provider.ts      # AiProvider interface (status + complete) every backend implements
│   │   ├── ai-provider-registry.ts
│   │   └── providers/          # claude-code-provider.ts, echo-provider.ts
│   ├── assistant/
│   │   ├── assistant-service.ts # One turn: context → provider → persisted exchange
│   │   └── module-prompts.ts   # Coaching system prompt per module
│   └── desktop/
│       ├── main-window.ts      # BrowserWindow with hardened webPreferences
│       ├── security.ts         # Navigation/window-open guards, permission denial, trusted URLs
│       └── app-info.ts
├── preload/
│   └── preload.ts              # Exposes the frozen window.desktop bridge. Nothing else.
├── renderer/                   # React app (Vite root)
│   ├── index.html
│   ├── main.tsx
│   ├── app/
│   │   ├── app.tsx             # Providers + routes
│   │   └── navigation.ts       # Sidebar groups, route → module, shortcuts
│   ├── components/
│   │   ├── ui/                 # shadcn/ui primitives: button, dialog, dropdown-menu, tabs, tooltip,
│   │   │                       #   card, badge, input/textarea/select, label
│   │   ├── layout/             # app-shell, sidebar, sidebar-item, top-bar, header, user-menu
│   │   ├── code-block.tsx      # Highlighted code with copy (theme-aware syntax colors)
│   │   ├── chat-message.tsx    # Markdown message; fenced code → CodeBlock
│   │   ├── loading-indicator.tsx  # spinner | dots | skeleton
│   │   ├── empty-state.tsx, error-state.tsx, confirm-dialog.tsx, form-card.tsx, toaster.tsx
│   ├── features/<feature>/     # <feature>-queries.ts (TanStack hooks) + components/
│   │   │                       #   assistant, conversations, interviews, problems, providers,
│   │   │                       #   settings, dashboard, modules, system
│   ├── hooks/                  # global shortcuts, media query
│   ├── pages/                  # Route screens; composition only
│   ├── stores/                 # Zustand: app-preferences, ui, interview-session, overlay, ai-provider
│   ├── lib/                    # ipc-client, query-client, query-keys, toast, format, cn()
│   └── styles/globals.css      # Tailwind v4 + design tokens (dark default, light)
└── types/                      # Ambient types (Forge's Vite globals)
```

### Routes

| Path               | Screen                                                         |
| ------------------ | -------------------------------------------------------------- |
| `/`                | Dashboard: welcome, modules, recent sessions, usage, AI status |
| `/coding`          | Coding Assistant                                               |
| `/screen-analyzer` | Screen Analyzer (pasted text for now)                          |
| `/behavioral`      | Behavioral Interviews                                          |
| `/system-design`   | System Design                                                  |
| `/phone-screen`    | Phone Screen Simulator                                         |
| `/history`         | Interview History (`?view=practice`, `?module=`, `?session=`)  |
| `/history/:id`     | Conversation transcript                                        |
| `/settings`        | Settings (`?tab=general\|ai\|about`)                           |

The assistant panel follows the page: on a module page it uses that module's prompt and
conversation, everywhere else the `general` one.

Import aliases: `@shared/*`, `@main/*`, `@renderer/*`. They are defined in `tsconfig.base.json` and
`vite.aliases.mts`. ESLint blocks the renderer and shared code from importing `electron`, `node:*`
or `@main/*`.

### Security baseline

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, no `<webview>`.
- The renderer only sees `window.desktop` (`invoke` + `platform`), frozen. No Electron objects cross the bridge.
- The main process only accepts IPC from the app's own top-level frame (dev-server origin or bundled
  `file://` path), validates every payload with Zod (strict objects, so unknown keys are rejected)
  and validates responses before sending them.
- Unexpected handler errors are logged in main and returned as a generic `INTERNAL_ERROR`, so no
  stack traces leak.
- Navigation and redirects away from the app are blocked. `window.open` is denied, and `https:`
  and `mailto:` links open in the system browser.
- All permission requests (camera, microphone, notifications…) are denied, except clipboard
  writes from the app's own page (used by the copy buttons).
- CSP is injected into `index.html`: strict in production, with HMR allowances in dev only.
- Electron Fuses at package time: no `RunAsNode`, no `NODE_OPTIONS`, no inspector flags, ASAR integrity on.

## Adding an IPC channel

1. Add the name to `IPC_CHANNELS` in `src/shared/ipc/channels.ts`.
2. Add `{ input, output }` Zod schemas to `ipcContracts` in `src/shared/ipc/contracts.ts`
   (use `z.undefined()` when there is no payload).
3. Implement the handler in `src/main/ipc/handlers.ts`. `IpcHandlers` is exhaustive, so the
   build fails until you do.
4. Call it from the renderer with `invoke('your:channel', payload)` inside a TanStack Query hook
   in `src/renderer/features/<feature>/`.

## Adding a database table

Append a migration to `src/main/database/migrations.ts` with the next `version`, then add a
repository under `src/main/database/repositories/`. Never edit a migration that has already shipped.

## Adding an AI provider

Implement `AiProvider` (`src/main/ai/ai-provider.ts`) in `src/main/ai/providers/`: `getStatus()`
reports whether it's usable (and how to fix it), `complete()` answers, and errors meant for the
user are thrown as `AiProviderError`. Register it in `createAiProviderRegistry()`. Providers run
only in the main process; any credential must stay there (Electron `safeStorage`).

## Data location

The SQLite file is `sisappInt.db` in Electron's `userData` directory
(`%APPDATA%\sisappInt` on Windows, `~/Library/Application Support/sisappInt` on macOS,
`~/.config/sisappInt` on Linux).
