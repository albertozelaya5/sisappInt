import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@renderer/lib/utils';
import { Button } from './ui/button';
import { Tooltip } from './ui/tooltip';

interface CopyButtonProps {
  text: string;
  /** Tooltip and accessible name before copying, e.g. "Copy code". */
  label?: string;
  className?: string;
}

/** Icon button that copies `text` and shows a check for a moment. */
export function CopyButton({ text, label = 'Copy', className }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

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
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(true);
      },
      () => undefined,
    );
  };

  const current = copied ? 'Copied' : label;
  return (
    <Tooltip content={current}>
      <Button
        size="icon"
        variant="ghost"
        className={cn('size-6 text-muted-foreground hover:text-foreground', className)}
        onClick={copy}
        aria-label={current}
      >
        {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
      </Button>
    </Tooltip>
  );
}
