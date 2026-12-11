'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/ui';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  sending: boolean;
  disabled: boolean;
  hint: string;
  onAddDocument: () => void;
  onSwitchDocument: () => void;
  error?: string;
}

/** Pinned composer: growing textarea, add/switch menu, one round send button. */
export function Composer({
  value,
  onChange,
  onSubmit,
  sending,
  disabled,
  hint,
  onAddDocument,
  onSwitchDocument,
  error,
}: ComposerProps) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const node = textarea.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, 168)}px`;
  }, [value]);

  useEffect(() => {
    if (!menuOpen) return;
    function close() {
      setMenuOpen(false);
    }
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuOpen]);

  const canSend = !disabled && !sending && value.trim().length > 0;

  return (
    <div className="w-full px-4 pb-4 sm:px-6">
      <div className="mx-auto w-full max-w-[720px]">
        {error && (
          <div
            role="alert"
            className="mb-2 rounded-field border border-danger/30 bg-danger-soft px-3 py-2 text-meta text-danger"
          >
            {error}
          </div>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          className="rounded-card border border-line bg-surface"
        >
          <div className="flex items-end gap-2 p-2">
            <div className="relative shrink-0">
              <button
                type="button"
                aria-label="Add or switch document"
                aria-expanded={menuOpen}
                onClick={(event) => {
                  event.stopPropagation();
                  setMenuOpen((current) => !current);
                }}
                className="flex size-9 items-center justify-center rounded-full text-ink-2 transition-colors duration-150 hover:bg-fill hover:text-ink"
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-5 stroke-current">
                  <path d="M10 4.5v11M4.5 10h11" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute bottom-11 left-0 z-20 w-52 overflow-hidden rounded-field border border-line bg-surface p-1 shadow-sm"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onAddDocument();
                    }}
                    className="flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-meta text-ink transition-colors duration-150 hover:bg-fill"
                  >
                    Add document
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onSwitchDocument();
                    }}
                    className="flex w-full items-center gap-2 rounded-[10px] px-2.5 py-2 text-left text-meta text-ink transition-colors duration-150 hover:bg-fill"
                  >
                    Switch document
                  </button>
                </div>
              )}
            </div>

            <label className="visually-hidden" htmlFor="composer-input">
              Ask a question about this document
            </label>
            <textarea
              ref={textarea}
              id="composer-input"
              rows={1}
              value={value}
              disabled={disabled || sending}
              autoComplete="off"
              placeholder="Ask about this document…"
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  if (canSend) onSubmit();
                }
              }}
              className="max-h-[168px] min-h-9 flex-1 resize-none bg-transparent px-1 py-1.5 text-body text-ink placeholder:text-ink-2 focus:outline-none disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={!canSend}
              aria-label={sending ? 'Searching this document' : 'Send question'}
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-150',
                canSend
                  ? 'bg-accent text-on-accent hover:bg-accent-hover'
                  : 'bg-fill text-ink-2 opacity-60',
              )}
            >
              {sending ? (
                <span
                  aria-hidden="true"
                  className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                />
              ) : (
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-5 stroke-current">
                  <path d="M10 15.5V5m0 0L5.75 9.25M10 5l4.25 4.25" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </div>
        </form>

        <p className="mt-2 text-center text-meta text-ink-2">{hint}</p>
      </div>
    </div>
  );
}
