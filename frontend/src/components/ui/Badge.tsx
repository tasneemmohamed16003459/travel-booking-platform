import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

const tones: Record<Tone, string> = {
  primary: 'bg-primary-100 text-primary-800',
  success: 'bg-success/15 text-success',
  warning: 'bg-accent-100 text-accent-700',
  danger: 'bg-danger/15 text-danger',
  neutral: 'bg-surface-subtle text-text-muted',
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

export function Badge({ className, tone = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}