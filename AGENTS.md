# AGENTS.md — fast context for this repo

Read this first instead of scanning the tree. It is the map; the code is the source of truth.
Keep it short and update it when a convention changes.

- **App name:** `sisappInt`. Product name, executable, repo folder and window title are all
  `sisappInt`.
- **What it is:** Electron 45 desktop app for technical interview practice (coding, behavioral,
  system design, phone screen, screen analysis, real-time voice, analytics).
- **Stack:** React 19 + TypeScript strict, Tailwind 4 + shadcn-style UI, React Router (hash),
  TanStack Query, Zustand, RHF + Zod, SQLite via `node:sqlite`. No native modules.
- **Tooling:** pnpm 12 only (never npm/yarn), Electron Forge 8 + Vite plugin.

## Commands

| Command                       | Does                                                                          |
| ----------------------------- | ----------------------------------------------------------------------------- |
| `pnpm dev`                    | Electron + Vite HMR (`pnpm start` is an alias)                                |
| `pnpm typecheck`              | `tsc` for node side (`tsconfig.node.json`) and renderer (`tsconfig.web.json`) |
| `pnpm lint` / `pnpm lint:fix` | ESLint, type-aware                                                            |
| `pnpm test`                   | Vitest (main process, in-memory SQLite)                                       |
| `pnpm check`                  | typecheck + lint + format:check + test — the gate before saying "done"        |
| `pnpm package`                | Bundles + packaged app in `out/<name>-win32-x64/` (no typecheck)              |
| `pnpm make`                   | typecheck, then installers (`out/make/squirrel.windows/x64/*.exe`)            |
| `pnpm build`                  | typecheck + package                                                           |

## Layout

```
src/main        Electron main process (Node). Entry: main.ts → bootstrap()
  ai/           provider registry, OpenAI-compatible providers, Ollama, Claude Code, Echo, structured output
  assistant/    assistant-service, prompt templates, answer evaluation
  database/     database.ts (open), migrations.ts, repositories/* (one per table)
  desktop/      main-window.ts, security.ts (CSP/sender checks), app-info.ts
  ipc/          handlers.ts (business logic), register-ipc.ts (sender + Zod validation), error-mapping.ts
  voice/        STT/TTS, voice service, whisper installer
  services.ts   composition root: builds services from the DB handle
src/preload     contextBridge; allow-lists channels from shared/ipc/channels.ts
src/shared      contracts/ (Zod schemas) and ipc/ (channels, contracts, result, bridge) — used by both sides
src/renderer    React app
  app/          app.tsx (routes), navigation.ts (sidebar/route table)
  pages/        one component per route
  features/<x>/ <x>-queries.ts (TanStack Query) + components/ + workspace components
  components/   ui/ primitives (shadcn style), layout/ shell, shared bits
  stores/       Zustand (client-only state, ids not records)
  lib/          ipc-client.ts, query-client.ts, query-keys.ts, format.ts, toast.ts
docs/           DATABASE.md, STATE.md, MASTER-ROADMAP.md, LIVE-VOICE.md, DEVELOPMENT-LOG.md
```

Aliases: `@shared/*`, `@main/*`, `@renderer/*` (see `vite.aliases.mts` + `tsconfig.base.json`).

## Request flow

`renderer/lib/ipc-client.ts` → `window.desktop.invoke` → `preload/preload.ts` (channel allow-list) →
`main/ipc/register-ipc.ts` (trusted sender + Zod in/out) → `main/ipc/handlers.ts` → `services.ts` →
`database/repositories/*` → SQLite. Errors come back as typed codes (`shared/ipc/result.ts`).

## Where to change what

| Task                 | Touch                                                                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add an IPC call      | `shared/ipc/channels.ts` → `shared/ipc/contracts.ts` → `main/ipc/handlers.ts` (+ `register-ipc.ts` if validation differs) → `renderer/lib/ipc-client.ts` → a `*-queries.ts` |
| Add a table/column   | `main/database/migrations.ts` (+ `migrations.test.ts`) → new repository → `services.ts`                                                                                     |
| Add an AI provider   | `main/ai/` (registry + provider) and `shared/contracts/ai.ts`                                                                                                               |
| Add a screen         | `renderer/pages/*` → `renderer/app/navigation.ts` → `renderer/app/app.tsx` → feature folder                                                                                 |
| New server data hook | `renderer/features/<x>/<x>-queries.ts` + key in `renderer/lib/query-keys.ts`                                                                                                |
| UI primitive         | `renderer/components/ui/*` (cva + `cn`)                                                                                                                                     |
| Packaging/name       | `package.json` (`name`, `productName`) and `forge.config.mts` (`packagerConfig.name`, `executableName`, MakerSquirrel `name`)                                               |

## Conventions

- Files kebab-case; components PascalCase; hooks `use-*`.
- Every IPC payload/response is Zod-validated on the main side; reuse the same schemas in forms.
- Server state lives in TanStack Query only (never copy into Zustand). Zustand keeps ids/flags and
  is persisted through `stores/persist.ts` (schema-validated, try/catch). See `docs/STATE.md`.
- Mutations declare `meta.invalidates`; keys live in `lib/query-keys.ts`.
- Styling: Tailwind utilities only, classes sorted by the Prettier plugin; tokens in `styles/globals.css`.
- Do not add native dependencies: SQLite is `node:sqlite` from Electron's runtime.
- User-facing copy is English.

## Gotchas

- `out/`, `.vite/`, `node_modules/` are build output — never edit by hand.
- `skipTaskbar` and `setContentProtection` in `main-window.ts` are intentional (overlay-style tool).
- App `userData` is `%APPDATA%\sisappInt` on Windows.
- Squirrel maker `name` must have no spaces (uses `sisappInt`).
- Windows: the repo folder cannot be renamed while a process holds it as CWD.

## Before reporting done

Run `pnpm typecheck` and `pnpm test` (or `pnpm check`). For packaging, confirm the `.exe` exists in
`out/` and reports the expected name.
