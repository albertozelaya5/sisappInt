import { Sparkles } from 'lucide-react';
import { Children, isValidElement, memo, type ReactNode } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@renderer/lib/utils';
import { CodeBlock } from './code-block';
import { CopyButton } from './copy-button';

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

const markdownComponents: Components = {
  // Fenced code → CodeBlock. Inline code keeps a light chip style.
  pre: ({ children }) => {
    const child = Children.toArray(children)[0];
    if (isValidElement<{ className?: string; children?: ReactNode }>(child)) {
      const language = /language-([\w+#-]+)/.exec(child.props.className ?? '')?.[1];
      return <CodeBlock code={textOf(child.props.children)} language={language} className="my-3" />;
    }
    return <pre>{children}</pre>;
  },
  code: ({ children }) => (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.86em]">{children}</code>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-primary underline-offset-4 hover:underline"
    >
      {children}
    </a>
  ),
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
  h1: ({ children }) => <h3 className="mt-4 mb-2 text-base font-semibold">{children}</h3>,
  h2: ({ children }) => <h3 className="mt-4 mb-2 text-[15px] font-semibold">{children}</h3>,
  h3: ({ children }) => <h4 className="mt-3 mb-1.5 font-semibold">{children}</h4>,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 pl-3 text-muted-foreground">{children}</blockquote>
  ),
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto rounded-lg border">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b bg-muted/50 px-3 py-1.5 font-medium">{children}</th>
  ),
  td: ({ children }) => <td className="border-b px-3 py-1.5 last:border-b-0">{children}</td>,
};

interface ChatMessageProps {
  role: 'user' | 'assistant';
  content: string;
  /** Small caption under the message, e.g. model and response time. */
  meta?: string | undefined;
  pending?: boolean;
  className?: string;
}

export const ChatMessage = memo(function ChatMessage({
  role,
  content,
  meta,
  pending = false,
  className,
}: ChatMessageProps) {
  // Hidden until hover so the transcript stays clean; always reachable with the keyboard.
  const copyButton = pending ? null : (
    <CopyButton
      text={content}
      label="Copy message"
      className="opacity-0 transition-opacity group-hover/message:opacity-100 focus-visible:opacity-100"
    />
  );

  if (role === 'user') {
    return (
      <div
        className={cn(
          'group/message flex flex-col items-end gap-1 motion-safe:animate-fade-in-up',
          className,
        )}
      >
        {/* no-drag: text inside a window drag region can't be selected. */}
        <div
          data-no-drag
          className={cn(
            'max-w-[85%] min-w-0 rounded-2xl rounded-br-md bg-secondary px-3.5 py-2 text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-secondary-foreground',
            pending && 'opacity-70',
          )}
        >
          {content}
        </div>
        {copyButton}
      </div>
    );
  }

  return (
    <div className={cn('group/message flex gap-3 motion-safe:animate-fade-in-up', className)}>
      <span
        aria-hidden
        className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-primary/15 text-primary"
      >
        <Sparkles className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div data-no-drag className="text-sm leading-relaxed break-words">
          <Markdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
            {content}
          </Markdown>
        </div>
        <div className="mt-1 flex items-center gap-2">
          {copyButton}
          {meta && <p className="text-xs text-muted-foreground">{meta}</p>}
        </div>
      </div>
    </div>
  );
});
