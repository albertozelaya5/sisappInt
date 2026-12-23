import { Check } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './ui/card';

interface FormCardProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  onSubmit: NonNullable<ComponentProps<'form'>['onSubmit']>;
  onDiscard: () => void;
  isDirty: boolean;
  isSubmitting: boolean;
  /** Show "Saved" after a successful save, until the next edit. */
  saved?: boolean;
  /** Extra footer content on the left, e.g. "Reset to defaults". */
  footerStart?: ReactNode;
}

/** Card + form with the standard Discard / Save footer used across Settings. */
export function FormCard({
  title,
  description,
  children,
  onSubmit,
  onDiscard,
  isDirty,
  isSubmitting,
  saved = false,
  footerStart,
}: FormCardProps) {
  return (
    <form noValidate onSubmit={onSubmit}>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </div>
        </CardHeader>
        <CardContent className="grid gap-5">{children}</CardContent>
        <CardFooter className="justify-end">
          <div className="mr-auto flex items-center gap-2">
            {saved && !isDirty && (
              <span className="inline-flex items-center gap-1.5 text-sm text-success">
                <Check className="size-4" aria-hidden /> Saved
              </span>
            )}
            {footerStart}
          </div>
          <Button variant="ghost" disabled={!isDirty || isSubmitting} onClick={onDiscard}>
            Discard
          </Button>
          <Button type="submit" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save changes'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}

export function CheckboxField({
  label,
  description,
  ...input
}: ComponentProps<'input'> & { label: string; description?: string }) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" {...input} />
      <span className="grid gap-0.5">
        <span className="font-medium">{label}</span>
        {description && <span className="text-[13px] text-muted-foreground">{description}</span>}
      </span>
    </label>
  );
}
