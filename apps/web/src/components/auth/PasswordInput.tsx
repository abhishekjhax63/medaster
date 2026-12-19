'use client';

import { useState } from 'react';
import { Input, type InputProps } from '@medaster/design-system';

/**
 * Password field with a show/hide reveal toggle. Keyboard-navigable and
 * announced to assistive tech via aria-pressed / aria-label.
 */
export function PasswordInput({ ...props }: Omit<InputProps, 'type' | 'endAdornment'>) {
  const [visible, setVisible] = useState(false);

  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      endAdornment={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="flex h-8 w-8 items-center justify-center rounded-xl text-meda-ink-muted transition hover:bg-meda-ink/5 hover:text-meda-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-meda-primary/40"
        >
          {visible ? (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M9.4 5.2A9.7 9.7 0 0 1 12 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.2-2.4 3.3M6.2 6.9C4 8.2 2.8 10 2.5 12c1 2.5 4.5 7 9.5 7 1 0 2-.2 2.8-.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M2.5 12C3.5 9.5 7 5 12 5s8.5 4.5 9.5 7C20.5 14.5 17 19 12 19s-8.5-4.5-9.5-7Z" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      }
    />
  );
}
