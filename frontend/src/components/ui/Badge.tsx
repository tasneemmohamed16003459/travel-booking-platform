import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

const tones: Record<Tone, string> = {
  primary: 'bg-primary-100 text-primary-800',
  success: 'bg-[#E8F6EF] text-[#2F7F5F]',
  warning: 'bg-[#FDF4E3] text-[#9A6E1F]',
  danger: 'bg-[#FDECEC] text-[#B34747]',
  neutral: 'bg-surface-subtle text-text-muted',
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

export function Badge({ className, tone = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}