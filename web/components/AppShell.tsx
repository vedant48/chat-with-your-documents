'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/Sidebar';
import { apiFetch, clearSession, getSession, signOutIfUnauthorized, type Conversation } from '@/lib/ui';

interface ConversationState {
  conversations: Conversation[];
  loading: boolean;
  refresh: () => Promise<void>;
}

const ConversationContext = createContext<ConversationState>({
  conversations: [],
  loading: true,
  refresh: async () => {},
});

export function useConversations(): ConversationState {
  return useContext(ConversationContext);
}

interface AppShellProps {
  activeDocumentId?: string;
  children: ReactNode;
}

/** Sidebar + main column. Owns the conversation list so every page shares it. */
export function AppShell({ activeDocumentId, children }: AppShellProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const data = await apiFetch<{ conversations: Conversation[] }>('/api/chats');
      setConversations(data.conversations);
    } catch (err) {
      setConversations([]);
      signOutIfUnauthorized(err, router);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    setEmail(session.email);
    void refresh();
  }, [refresh, router]);

  function handleSignOut() {
    clearSession();
    router.replace('/login');
  }

  async function handleDelete(conversation: Conversation) {
    setConversations((current) => current.filter((item) => item.id !== conversation.id));
    try {
      await apiFetch(`/api/chats/${conversation.id}`, { method: 'DELETE' });
    } catch {
      // Put it back if the server refused.
    }
    await refresh();
  }

  return (
    <ConversationContext.Provider value={{ conversations, loading, refresh }}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className="flex h-dvh overflow-hidden bg-canvas">
        <Sidebar
          conversations={conversations}
          loading={loading}
          activeDocumentId={activeDocumentId}
          email={email}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onNewChat={() => {
            setSidebarOpen(false);
            router.push('/?new=1');
          }}
          onDelete={handleDelete}
          onSignOut={handleSignOut}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-3 border-b border-line px-4 py-3 lg:hidden">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="flex size-9 items-center justify-center rounded-field text-ink-2 transition-colors duration-150 hover:bg-fill hover:text-ink"
            >
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-5 stroke-current">
                <path d="M3.5 6h13M3.5 10h13M3.5 14h13" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
            <span className="text-subhead font-semibold text-ink" translate="no">
              DocChat
            </span>
          </header>

          <main id="main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col">
            {children}
          </main>
        </div>
      </div>
    </ConversationContext.Provider>
  );
}
