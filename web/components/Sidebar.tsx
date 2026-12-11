'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { cn, conversationLabel, formatDay, type Conversation } from '@/lib/ui';

interface SidebarProps {
  conversations: Conversation[];
  loading: boolean;
  activeDocumentId?: string;
  email: string;
  open: boolean;
  onClose: () => void;
  onNewChat: () => void;
  onDelete: (conversation: Conversation) => void;
  onSignOut: () => void;
}

const GROUPS = ['Today', 'Yesterday', 'Earlier'] as const;

export function Sidebar({
  conversations,
  loading,
  activeDocumentId,
  email,
  open,
  onClose,
  onNewChat,
  onDelete,
  onSignOut,
}: SidebarProps) {
  const [confirming, setConfirming] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const buckets: Record<(typeof GROUPS)[number], Conversation[]> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };
    for (const conversation of conversations) {
      buckets[formatDay(conversation.lastMessageAt)].push(conversation);
    }
    return buckets;
  }, [conversations]);

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/25 lg:hidden"
        />
      )}

      <aside
        aria-label="Conversations"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col border-r border-line bg-sidebar backdrop-blur-xl transition-transform duration-150 lg:static lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2 text-subhead font-semibold text-ink" translate="no">
            <span className="flex size-6 items-center justify-center rounded-[7px] bg-ink text-canvas" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none" className="size-3.5 stroke-current">
                <path d="M6 3.5h5l3.5 3.5v9.5H6a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1Z" strokeWidth="1.3" />
                <path d="M11 3.75V7h3.25" strokeWidth="1.3" />
              </svg>
            </span>
            DocChat
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex size-8 items-center justify-center rounded-full text-ink-2 transition-colors duration-150 hover:bg-fill hover:text-ink lg:hidden"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-4 stroke-current">
              <path d="m5 5 10 10M15 5 5 15" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="px-3">
          <button
            type="button"
            onClick={onNewChat}
            className="flex w-full items-center gap-2 rounded-field border border-line-strong bg-surface px-3 py-2 text-meta font-medium text-ink transition-colors duration-150 hover:bg-surface-2"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-4 stroke-current">
              <path d="M10 4.5v11M4.5 10h11" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            New chat
          </button>
        </div>

        <nav className="mt-4 flex-1 overflow-y-auto px-2 pb-2">
          {loading ? (
            <p className="px-2 py-3 text-meta text-ink-2">Loading conversations…</p>
          ) : conversations.length === 0 ? (
            <p className="px-2 py-3 text-meta text-ink-2">
              No conversations yet. Add a document to start one.
            </p>
          ) : (
            GROUPS.map((group) =>
              grouped[group].length === 0 ? null : (
                <div key={group} className="mb-2">
                  <p className="px-2 py-1 text-meta font-medium text-ink-2">{group}</p>
                  <ul className="flex flex-col gap-0.5">
                    {grouped[group].map((conversation) => {
                      const active = conversation.documentId === activeDocumentId;
                      return (
                        <li key={conversation.id} className="group relative">
                          <Link
                            href={`/documents/${conversation.documentId}`}
                            onClick={onClose}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                              'block rounded-field py-2 pl-2.5 pr-9 transition-colors duration-150',
                              active ? 'bg-fill' : 'hover:bg-fill/60',
                            )}
                          >
                            <span className="block truncate text-meta font-medium text-ink">
                              {conversationLabel(conversation)}
                            </span>
                            <span className="block truncate text-meta text-ink-2">
                              {conversation.documentTitle}
                            </span>
                          </Link>

                          {confirming === conversation.id ? (
                            <span className="absolute right-1 top-1.5 flex items-center gap-1 rounded-field bg-surface px-1 py-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirming(null);
                                  onDelete(conversation);
                                }}
                                className="rounded-[8px] px-1.5 py-0.5 text-meta text-danger transition-colors duration-150 hover:bg-danger-soft"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirming(null)}
                                className="rounded-[8px] px-1.5 py-0.5 text-meta text-ink-2 transition-colors duration-150 hover:bg-fill"
                              >
                                Keep
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirming(conversation.id)}
                              aria-label={`Delete conversation ${conversationLabel(conversation)}`}
                              className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-ink-2 opacity-0 transition-opacity duration-150 hover:bg-fill hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
                            >
                              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-4 stroke-current">
                                <path
                                  d="M4.5 6h11M8 6V4.5h4V6m2.5 0-.55 9.1a1 1 0 0 1-1 .9h-5.9a1 1 0 0 1-1-.9L5.5 6m2.75 3v4m3.5-4v4"
                                  strokeWidth="1.3"
                                  strokeLinecap="round"
                                />
                              </svg>
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ),
            )
          )}
        </nav>

        <div className="border-t border-line p-3">
          <div className="flex items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-fill text-meta font-medium uppercase text-ink-2">
              {email.slice(0, 1) || '?'}
            </span>
            <span className="truncate text-meta text-ink-2" title={email}>
              {email}
            </span>
          </div>
          <div className="mt-2 flex flex-col gap-0.5">
            <Link
              href="/settings"
              className="rounded-field px-2 py-1.5 text-meta text-ink-2 transition-colors duration-150 hover:bg-fill hover:text-ink"
            >
              Settings
            </Link>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-field px-2 py-1.5 text-left text-meta text-ink-2 transition-colors duration-150 hover:bg-fill hover:text-ink"
            >
              Sign out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
