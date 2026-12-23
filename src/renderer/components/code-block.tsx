import { Highlight, type PrismTheme } from 'prism-react-renderer';
import { cn } from '@renderer/lib/utils';
import { useAppPreferencesStore } from '@renderer/stores/app-preferences-store';
import type { AppPreferences } from '@shared/contracts/app-preferences';
import { CopyButton } from './copy-button';

const CODE_FONT_CLASSES: Record<AppPreferences['codeFontSize'], string> = {
  sm: 'text-xs',
  md: 'text-[13px]',
  lg: 'text-[15px]',
};

/** Colors come from CSS variables, so code follows the light/dark theme automatically. */
const theme: PrismTheme = {
  plain: { color: 'var(--syntax-plain)', backgroundColor: 'transparent' },
  styles: [
    {
      types: ['comment', 'prolog', 'doctype', 'cdata'],
      style: { color: 'var(--syntax-comment)', fontStyle: 'italic' },
    },
    {
      types: ['keyword', 'boolean', 'selector', 'important', 'atrule'],
      style: { color: 'var(--syntax-keyword)' },
    },
    {
      types: ['string', 'char', 'attr-value', 'regex', 'inserted'],
      style: { color: 'var(--syntax-string)' },
    },
    {
      types: ['number', 'constant', 'symbol', 'deleted'],
      style: { color: 'var(--syntax-number)' },
    },
    { types: ['function', 'method'], style: { color: 'var(--syntax-function)' } },
    {
      types: ['class-name', 'builtin', 'tag', 'property', 'attr-name'],
      style: { color: 'var(--syntax-type)' },
    },
    { types: ['punctuation', 'operator'], style: { color: 'var(--syntax-punctuation)' } },
  ],
};

const LANGUAGE_ALIASES: Record<string, string> = {
  ts: 'typescript',
  js: 'javascript',
  py: 'python',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  yml: 'yaml',
  'c++': 'cpp',
  golang: 'go',
};

const LANGUAGE_LABELS: Record<string, string> = {
  typescript: 'TypeScript',
  tsx: 'TSX',
  javascript: 'JavaScript',
  jsx: 'JSX',
  python: 'Python',
  java: 'Java',
  cpp: 'C++',
  go: 'Go',
  rust: 'Rust',
  sql: 'SQL',
  bash: 'Shell',
  json: 'JSON',
  yaml: 'YAML',
};

interface CodeBlockProps {
  code: string;
  language?: string | undefined;
  showLineNumbers?: boolean;
  className?: string;
}

export function CodeBlock({ code, language, showLineNumbers, className }: CodeBlockProps) {
  const normalized = (language ?? '').toLowerCase();
  const prismLanguage = LANGUAGE_ALIASES[normalized] ?? (normalized || 'text');
  const label = LANGUAGE_LABELS[prismLanguage] ?? (normalized || 'Text');
  const source = code.replace(/\n$/, '');
  const lineNumberMode = useAppPreferencesStore((state) => state.lineNumbers);
  const fontSize = useAppPreferencesStore((state) => state.codeFontSize);
  const lineNumbers =
    showLineNumbers ??
    (lineNumberMode === 'auto' ? source.split('\n').length > 4 : lineNumberMode === 'always');

  return (
    <div className={cn('group/code overflow-hidden rounded-lg border bg-code', className)}>
      <div className="flex h-8 items-center justify-between border-b px-3">
        <span className="font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
          {label}
        </span>
        <CopyButton text={source} label="Copy code" />
      </div>
      <Highlight theme={theme} code={source} language={prismLanguage}>
        {({ tokens, getLineProps, getTokenProps }) => (
          <pre
            className={cn(
              'overflow-x-auto py-3 font-mono leading-relaxed',
              CODE_FONT_CLASSES[fontSize],
            )}
          >
            <code className="grid min-w-max">
              {tokens.map((line, lineIndex) => (
                <span key={lineIndex} {...getLineProps({ line })} className="flex px-3">
                  {lineNumbers && (
                    <span
                      aria-hidden
                      className="mr-4 inline-block w-6 shrink-0 text-right text-muted-foreground/50 select-none"
                    >
                      {lineIndex + 1}
                    </span>
                  )}
                  <span>
                    {line.map((token, tokenIndex) => (
                      <span key={tokenIndex} {...getTokenProps({ token })} />
                    ))}
                  </span>
                </span>
              ))}
            </code>
          </pre>
        )}
      </Highlight>
    </div>
  );
}
