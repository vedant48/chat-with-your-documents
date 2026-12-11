'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/ui';

export interface Citation {
  chunkId: string;
  page: number | null;
  snippet: string;
}

/**
 * The source row under an answer: how many passages the answer used, a chip
 * per page, and the passage text on click. Collapsed by default so the answer
 * stays the focus.
 */
export function SourceList({ citations }: { citations: Citation[] }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Opening the panel grows the thread under the reader; nudge it into view.
  useEffect(() => {
    if (open) panel.current?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  if (citations.length === 0) return null;

  const visible = active === null ? citations : [citations[active]];

  function select(index: number) {
    if (active === index && open) {
      setOpen(false);
      setActive(null);
      return;
    }
    setActive(index);
    setOpen(true);
  }

  return (
    <div ref={panel} className="mt-3 overflow-hidden rounded-field border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => {
            setOpen((current) => !current);
            if (open) setActive(null);
          }}
          aria-expanded={open}
          className="flex items-center gap-1.5 text-meta text-ink-2 transition-colors duration-150 hover:text-ink"
        >
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="size-4 stroke-current">
            <path d="M4.75 2.5h4.5l3 3v7.25h-7.5a1 1 0 0 1-1-1v-8.25a1 1 0 0 1 1-1Z" strokeWidth="1.2" />
            <path d="M9 2.75v3h3M6 8.5h4.5M6 10.75h3" strokeWidth="1.2" />
          </svg>
          <span>
            {citations.length} {citations.length === 1 ? 'source' : 'sources'}
          </span>
          <svg
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className={cn(
              'size-3.5 stroke-current transition-transform duration-150',
              open && 'rotate-180',
            )}
          >
            <path d="m4 6 4 4 4-4" strokeWidth="1.4" />
          </svg>
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {citations.map((citation, index) => (
            <button
              key={`${citation.chunkId}-${index}`}
              type="button"
              onClick={() => select(index)}
              aria-pressed={open && active === index}
              className={cn(
                'rounded-pill px-2.5 py-1 text-meta transition-colors duration-150',
                open && active === index
                  ? 'bg-accent-soft text-accent'
                  : 'bg-fill text-ink-2 hover:text-ink',
              )}
            >
              p. {citation.page ?? '?'}
            </button>
          ))}
        </div>
      </div>

      {open && (
        <div className="border-t border-line">
          {visible.map((citation) => {
            const index = citations.indexOf(citation);
            return (
              <figure key={`${citation.chunkId}-body-${index}`} className="px-3 py-3">
                <figcaption className="mb-1.5 flex items-center justify-between text-meta text-ink-2">
                  <span>Source {index + 1}</span>
                  <span>Page {citation.page ?? 'not specified'}</span>
                </figcaption>
                <blockquote className="text-meta text-ink-2">{citation.snippet}</blockquote>
              </figure>
            );
          })}
        </div>
      )}
    </div>
  );
}
