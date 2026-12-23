import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import type { AiCompletionRequest, AiCompletionResult } from '@shared/contracts/ai';
/**
 * Models included in a Claude subscription. Models that need extra usage credits
 * (e.g. Opus on the Pro plan) are intentionally not offered.
 */
const CLAUDE_CODE_MODELS = ['sonnet', 'haiku'] as const;
type ClaudeCodeModel = (typeof CLAUDE_CODE_MODELS)[number];

function isClaudeCodeModel(value: string | undefined): value is ClaudeCodeModel {
  return (CLAUDE_CODE_MODELS as readonly (string | undefined)[]).includes(value);
}
import {
  AiProviderError,
  type AiCompletionOptions,
  type AiProvider,
  type AiProviderStatus,
} from '../ai-provider';

const STATUS_TTL_MS = 60_000;
const STATUS_TIMEOUT_MS = 20_000;
const DEFAULT_COMPLETION_TIMEOUT_MS = 180_000;
const MAX_OUTPUT_BYTES = 8 * 1024 * 1024;

/**
 * Variables that make a nested `claude` think it runs inside another Claude Code session
 * (e.g. when the app itself is started from a Claude Code terminal).
 */
const ENV_BLOCKLIST = [
  'CLAUDECODE',
  'CLAUDE_CODE_ENTRYPOINT',
  'CLAUDE_CODE_SSE_PORT',
  'ELECTRON_RUN_AS_NODE',
];

const MODEL_INFO: Record<ClaudeCodeModel, { label: string; description: string }> = {
  sonnet: { label: 'Sonnet', description: 'Best quality included in your plan. Recommended.' },
  haiku: { label: 'Haiku', description: 'Fastest replies; lighter reasoning.' },
};

interface RunResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

interface ClaudeResultJson {
  type?: unknown;
  is_error?: unknown;
  result?: unknown;
  api_error?: unknown;
  api_error_status?: unknown;
  modelUsage?: unknown;
}

function findOnPath(names: readonly string[]): string | null {
  const directories = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  const extraDirectories = [
    path.join(os.homedir(), '.local', 'bin'),
    path.join(os.homedir(), '.claude', 'local'),
  ];
  for (const directory of [...directories, ...extraDirectories]) {
    for (const name of names) {
      const candidate = path.join(directory, name);
      try {
        if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
      } catch {
        // Unreadable PATH entry: skip it.
      }
    }
  }
  return null;
}

function findClaudeExecutable(): string | null {
  return process.platform === 'win32'
    ? findOnPath(['claude.exe', 'claude.cmd'])
    : findOnPath(['claude']);
}

function childEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const key of ENV_BLOCKLIST) Reflect.deleteProperty(env, key);
  return env;
}

/** `.cmd` shims (npm installs) can only run through the shell, so quote every argument. */
function quoteForCmd(arg: string): string {
  if (arg === '') return '""';
  return /[\s"&|<>^]/.test(arg) ? `"${arg.replace(/"/g, '""')}"` : arg;
}

function run(
  executable: string,
  args: readonly string[],
  options: { cwd: string; input?: string; timeoutMs: number; signal?: AbortSignal | undefined },
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const useShell = executable.toLowerCase().endsWith('.cmd');
    const child = useShell
      ? spawn(quoteForCmd(executable), args.map(quoteForCmd), {
          cwd: options.cwd,
          env: childEnv(),
          shell: true,
          windowsHide: true,
        })
      : spawn(executable, [...args], { cwd: options.cwd, env: childEnv(), windowsHide: true });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onAbort);
      callback();
    };

    const onAbort = () => {
      child.kill();
      finish(() => {
        reject(new AiProviderError('The request was cancelled.'));
      });
    };

    const timer = setTimeout(() => {
      child.kill();
      finish(() => {
        reject(new AiProviderError('Claude Code took too long to answer. Try again.'));
      });
    }, options.timeoutMs);

    options.signal?.addEventListener('abort', onAbort, { once: true });

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
      if (stdout.length > MAX_OUTPUT_BYTES) child.kill();
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });

    child.on('error', (error) => {
      finish(() => {
        reject(new AiProviderError('Could not start Claude Code.', { cause: error }));
      });
    });
    child.on('close', (code) => {
      finish(() => {
        resolve({ code, stdout, stderr });
      });
    });

    child.stdin.on('error', () => {
      // The process may exit before reading stdin; the close handler reports the outcome.
    });
    child.stdin.end(options.input ?? '');
  });
}

function parseJson(value: string): unknown {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    // Some versions print log lines before the JSON; use the last line.
    const lastLine = trimmed.split(/\r?\n/).pop() ?? '';
    try {
      return JSON.parse(lastLine);
    } catch {
      return null;
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function describeApiError(result: ClaudeResultJson): string {
  const code = typeof result.api_error === 'string' ? result.api_error : '';
  const status = typeof result.api_error_status === 'number' ? result.api_error_status : 0;
  const message = typeof result.result === 'string' ? result.result : '';

  if (code.includes('credits')) {
    return 'That model needs extra usage credits on your plan. Choose Sonnet or Haiku in Settings → AI.';
  }
  if (status === 401 || /log ?in|sign ?in|authenticat/i.test(message)) {
    return 'Claude Code is not signed in. Run `claude` in a terminal, sign in, then press Re-check.';
  }
  if (status === 429 || /limit/i.test(message)) {
    return 'You reached your plan’s usage limit for now. Try again later.';
  }
  return message || 'Claude Code returned an error.';
}

/** Turns the conversation into one prompt, since `claude -p` takes a single message. */
export function buildPrompt(messages: AiCompletionRequest['messages']): string {
  if (messages.length === 1) return messages[0]?.content ?? '';
  const transcript = messages
    .slice(0, -1)
    .map((message) => `<${message.role}>\n${message.content}\n</${message.role}>`)
    .join('\n\n');
  const last = messages.at(-1)?.content ?? '';
  return `Conversation so far:\n\n${transcript}\n\nReply to the user's latest message:\n\n${last}`;
}

/**
 * Uses the Claude Code CLI the user already has installed and signed in to, so requests
 * count against their Claude subscription instead of a paid API key. Each call runs
 * `claude -p` with no tools, no MCP servers and no user customizations: it can only answer.
 */
export class ClaudeCodeProvider implements AiProvider {
  readonly id = 'claude-code';
  readonly label = 'Claude Code (your subscription)';
  readonly kind = 'local' as const;
  readonly description =
    'Uses the Claude Code CLI on this computer and your Claude plan. No API key or extra cost.';
  readonly models = CLAUDE_CODE_MODELS.map((id) => ({ id, ...MODEL_INFO[id] }));
  readonly defaultModel: ClaudeCodeModel = 'sonnet';

  readonly #workdir: string;
  #cachedStatus: { status: AiProviderStatus; at: number } | null = null;

  /** @param workdir Neutral folder to run in, so no project CLAUDE.md is picked up. */
  constructor(workdir: string) {
    this.#workdir = workdir;
  }

  async getStatus(refresh = false): Promise<AiProviderStatus> {
    if (!refresh && this.#cachedStatus && Date.now() - this.#cachedStatus.at < STATUS_TTL_MS) {
      return this.#cachedStatus.status;
    }
    const status = await this.#checkStatus();
    this.#cachedStatus = { status, at: Date.now() };
    return status;
  }

  async complete(
    request: AiCompletionRequest,
    options: AiCompletionOptions = {},
  ): Promise<AiCompletionResult> {
    const executable = findClaudeExecutable();
    if (!executable) {
      throw new AiProviderError('Claude Code is not installed. Install it, then press Re-check.');
    }

    const model = isClaudeCodeModel(options.model) ? options.model : this.defaultModel;

    const args = [
      '-p',
      '--safe-mode',
      '--strict-mcp-config',
      '--tools',
      '',
      '--no-session-persistence',
      '--output-format',
      'json',
      '--model',
      model,
    ];
    if (request.system) args.push('--system-prompt-file', this.#writeSystemPrompt(request.system));

    const result = await run(executable, args, {
      cwd: this.#ensureWorkdir(),
      input: buildPrompt(request.messages),
      timeoutMs: options.timeoutMs ?? DEFAULT_COMPLETION_TIMEOUT_MS,
      signal: options.signal,
    });

    const parsed = parseJson(result.stdout);
    if (!isRecord(parsed)) {
      const detail = result.stderr.trim().split(/\r?\n/).slice(-3).join(' ');
      throw new AiProviderError(
        detail ? `Claude Code failed: ${detail}` : 'Claude Code did not return a response.',
      );
    }

    const json = parsed as ClaudeResultJson;
    if (json.is_error === true) {
      this.#cachedStatus = null;
      throw new AiProviderError(describeApiError(json));
    }
    if (typeof json.result !== 'string' || json.result.trim() === '') {
      throw new AiProviderError('Claude Code returned an empty response. Try again.');
    }

    const usedModel = isRecord(json.modelUsage) ? Object.keys(json.modelUsage)[0] : undefined;
    return { providerId: this.id, model: usedModel ?? model, text: json.result };
  }

  async #checkStatus(): Promise<AiProviderStatus> {
    const executable = findClaudeExecutable();
    if (!executable) {
      return {
        state: 'not-installed',
        detail:
          'Claude Code was not found on this computer. Install it from claude.com/claude-code, then press Re-check.',
      };
    }

    try {
      const result = await run(executable, ['auth', 'status', '--json'], {
        cwd: this.#ensureWorkdir(),
        timeoutMs: STATUS_TIMEOUT_MS,
      });
      const parsed = parseJson(result.stdout);
      if (!isRecord(parsed)) {
        return { state: 'error', detail: 'Could not read the Claude Code sign-in status.' };
      }
      if (parsed.loggedIn !== true) {
        return {
          state: 'signed-out',
          detail:
            'Claude Code is installed but not signed in. Run `claude` in a terminal and sign in.',
        };
      }
      // Only the plan name is surfaced; account details stay in the main process.
      const plan = typeof parsed.subscriptionType === 'string' ? parsed.subscriptionType : '';
      return {
        state: 'ready',
        detail: plan
          ? `Signed in with your Claude ${plan.charAt(0).toUpperCase()}${plan.slice(1)} plan.`
          : 'Signed in.',
      };
    } catch (error) {
      return {
        state: 'error',
        detail: error instanceof AiProviderError ? error.message : 'Could not check Claude Code.',
      };
    }
  }

  #ensureWorkdir(): string {
    mkdirSync(this.#workdir, { recursive: true });
    return this.#workdir;
  }

  /** System prompts are passed as files to avoid command-line length and quoting limits. */
  #writeSystemPrompt(system: string): string {
    const directory = path.join(this.#ensureWorkdir(), 'prompts');
    mkdirSync(directory, { recursive: true });
    const file = path.join(
      directory,
      `${createHash('sha256').update(system).digest('hex').slice(0, 16)}.md`,
    );
    if (!existsSync(file)) writeFileSync(file, system, 'utf8');
    return file;
  }
}
