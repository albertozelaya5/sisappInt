import { Check, Copy } from 'lucide-react';
import { Highlight, type PrismTheme } from 'prism-react-renderer';
import { useEffect, useState } from 'react';
import { cn } from '@renderer/lib/utils';
import { Button } from './ui/button';
import { Tooltip } from './ui/tooltip';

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
  const [copied, setCopied] = useState(false);
  const normalized = (language ?? '').toLowerCase();
  const prismLanguage = LANGUAGE_ALIASES[normalized] ?? (normalized || 'text');
  const label = LANGUAGE_LABELS[prismLanguage] ?? (normalized || 'Text');
  const source = code.replace(/\n$/, '');
  const lineNumbers = showLineNumbers ?? source.split('\n').length > 4;

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => {
      setCopied(false);
    }, 1500);
    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  const copy = () => {
    navigator.clipboard.writeText(source).then(
      () => {
        setCopied(true);
      },
      () => undefined,
    );
  };

  return (
    <div className={cn('group/code overflow-hidden rounded-lg border bg-code', className)}>
      <div className="flex h-8 items-center justify-between border-b px-3">
        <span className="font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
          {label}
        </span>
        <Tooltip content={copied ? 'Copied' : 'Copy code'}>
          <Button
            size="icon"
            variant="ghost"
            className="size-6"
            onClick={copy}
            aria-label={copied ? 'Copied' : 'Copy code'}
          >
            {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          </Button>
        </Tooltip>
      </div>
      <Highlight theme={theme} code={source} language={prismLanguage}>
        {({ tokens, getLineProps, getTokenProps }) => (
          <pre className="overflow-x-auto py-3 font-mono text-[13px] leading-relaxed">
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
