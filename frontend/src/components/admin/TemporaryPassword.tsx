'use client';

import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';

// Cryptographically secure random whole numbers (Math.random is not safe for passwords)
function randomInts(count: number): number[] {
  const random = new Uint32Array(count);
  crypto.getRandomValues(random);
  return Array.from(random);
}

function pick(chars: string, count: number): string[] {
  return randomInts(count).map((n) => chars[n % chars.length]);
}

// ACC-13, ACC-07a: a random temporary password that follows the ACC-01 rules
// (at least 8 characters, at least one letter and one digit). Look-alike characters
// such as 0/O and 1/l are left out so it is easy to read out to the moderator.
export function generateTemporaryPassword(): string {
  const chars = [...pick(LETTERS, 8), ...pick(DIGITS, 2)];
  // Shuffle so the digits are not always at the end
  const random = randomInts(chars.length);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = random[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

// Shows a temporary password once, with a copy button
export function TemporaryPasswordBox({ password }: { password: string }) {
  const { show } = useToast();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      show('success', 'Password copied.');
    } catch {
      show('error', 'Could not copy. Select the password and copy it manually.');
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 rounded border border-border bg-surface-muted px-3 py-2">
        <code className="flex-1 select-all font-mono text-base text-text">{password}</code>
        <Button type="button" variant="secondary" size="sm" onClick={copy}>
          <Copy className="h-4 w-4" />
          Copy
        </Button>
      </div>
      <p className="text-xs text-text-muted">
        This password is shown only once. Share it securely. The user must change it at first login.
      </p>
    </div>
  );
}