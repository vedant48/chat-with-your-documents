'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell, useConversations } from '@/components/AppShell';
import { ChatMessage, type ChatMessageData } from '@/components/ChatMessage';
import { Composer } from '@/components/Composer';
import { UploadDialog } from '@/components/UploadDialog';
import { ApiError, apiFetch, getSession, signOutIfUnauthorized, type DocumentItem } from '@/lib/ui';

interface ChatInitResponse {
  chat: { id: string; title: string | null };
  documentTitle?: string;
}

interface MessagesResponse {
  chat: { id: string; title: string | null };
  messages: ChatMessageData[];
}

const SUGGESTIONS = ['Give me a concise summary', 'What are the key ideas?', 'Find important dates or numbers'];

function ConversationView() {
  const router = useRouter();
  const { refresh } = useConversations();
  const [documentId, setDocumentId] = useState('');
  const [chatId, setChatId] = useState<string | null>(null);
  const [documentTitle, setDocumentTitle] = useState('this document');
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState<'add' | 'switch' | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [replaced, setReplaced] = useState<{ currentDocumentId: string | null; currentVersion: number | null; supersededVersion: number | null } | null>(null);

  // The document id is the last path segment, so this works under the
  // /documents/:id rewrite in dev and as a static export on Amplify.
  useEffect(() => {
    const segments = window.location.pathname.split('/').filter(Boolean);
    setDocumentId(segments[segments.length - 1] ?? '');
  }, []);

  useEffect(() => {
    if (!documentId) return;
    if (!getSession()) {
      router.replace('/login');
      return;
    }

    let active = true;
    async function open() {
      try {
        setError('');
        const init = await apiFetch<ChatInitResponse>('/api/chats', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentId }),
        });
        if (!active) return;
        setChatId(init.chat.id);
        setDocumentTitle(init.documentTitle || 'this document');

        const history = await apiFetch<MessagesResponse>(`/api/chats/${init.chat.id}/messages`);
        if (!active) return;
        setMessages(history.messages);
        setReady(true);
      } catch (err) {
        if (!active) return;
        if (signOutIfUnauthorized(err, router)) return;
        if (err instanceof ApiError && err.status === 409) {
          const body = err.body as { currentDocumentId?: string | null; currentVersion?: number | null; supersededVersion?: number | null };
          setReplaced({
            currentDocumentId: body.currentDocumentId ?? null,
            currentVersion: body.currentVersion ?? null,
            supersededVersion: body.supersededVersion ?? null,
          });
          return;
        }
        setError(err instanceof Error ? err.message : 'Failed to open this conversation.');
      } finally {
        if (active) setLoading(false);
      }
    }

    void open();
    return () => {
      active = false;
    };
  }, [documentId, router]);

  const openDialog = useCallback(
    async (mode: 'add' | 'switch') => {
      setDialog(mode);
      if (mode !== 'switch') return;
      setLoadingDocuments(true);
      try {
        const data = await apiFetch<{ documents: DocumentItem[] }>('/api/documents');
        setDocuments(data.documents);
      } catch {
        setDocuments([]);
      } finally {
        setLoadingDocuments(false);
      }
    },
    [],
  );

  async function handleSend() {
    const trimmed = question.trim();
    if (!trimmed || !chatId || sending) return;

    const optimisticId = `temp-${Date.now()}`;
    setMessages((current) => [...current, { id: optimisticId, role: 'user', content: trimmed }]);
    setQuestion('');
    setSending(true);
    setError('');

    try {
      const { message } = await apiFetch<{ message: ChatMessageData; chatTitle?: string | null }>(
        `/api/chats/${chatId}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: trimmed }),
        },
      );
      setMessages((current) => [...current, message]);
      void refresh();
    } catch (err) {
      setMessages((current) => current.filter((item) => item.id !== optimisticId));
      setQuestion(trimmed);
      setError(err instanceof Error ? err.message : 'Could not get an answer. Your question is ready to retry.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[720px] px-4 sm:px-6">
          {!replaced && (
          <div className="sticky top-0 z-10 -mx-4 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
            <div className="flex items-center gap-2 rounded-pill border border-line bg-surface px-3 py-1.5">
              <span className="flex size-4 items-center justify-center text-ink-2" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none" className="size-4 stroke-current">
                  <path d="M4.75 2.5h4.5l3 3v7.25h-7.5a1 1 0 0 1-1-1v-8.25a1 1 0 0 1 1-1Z" strokeWidth="1.2" />
                  <path d="M9 2.75v3h3" strokeWidth="1.2" />
                </svg>
              </span>
              <span className="min-w-0 truncate text-meta text-ink-2">{documentTitle}</span>
              <button
                type="button"
                onClick={() => void openDialog('switch')}
                className="ml-auto shrink-0 rounded-pill px-2 py-0.5 text-meta text-ink-2 transition-colors duration-150 hover:bg-fill hover:text-ink"
              >
                Switch
              </button>
            </div>
          </div>
          )}

          {loading ? (
            <p className="mt-10 text-body text-ink-2">Opening your document…</p>
          ) : replaced ? (
            <div className="py-16">
              <h1 className="text-title font-semibold text-ink">
                This document was replaced by a newer version
              </h1>
              <p className="mt-2 text-body text-ink-2">
                {replaced.supersededVersion
                  ? `Version ${replaced.supersededVersion} is no longer the current copy`
                  : 'This copy is no longer current'}
                {replaced.currentVersion ? `, and version ${replaced.currentVersion} is now in use.` : '.'}
                {' '}Its conversation is kept, but answers come from the current version.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {replaced.currentDocumentId && (
                  <button
                    type="button"
                    onClick={() => router.push(`/documents/${replaced.currentDocumentId}`)}
                    className="rounded-field bg-ink px-4 py-2 text-meta font-medium text-canvas transition-colors duration-150 hover:bg-ink/85"
                  >
                    Open the current version
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => router.push('/')}
                  className="rounded-field border border-line-strong bg-surface px-4 py-2 text-meta font-medium text-ink transition-colors duration-150 hover:bg-surface-2"
                >
                  Back to documents
                </button>
              </div>
            </div>
          ) : !ready && error ? (
            <div className="mt-10">
              <p className="text-body text-ink">{error}</p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-3 text-meta text-accent underline-offset-4 hover:underline"
              >
                Try again
              </button>
            </div>
          ) : messages.length === 0 ? (
            <div className="py-16">
              <h1 className="text-title font-semibold text-ink">What would you like to understand?</h1>
              <p className="mt-2 text-body text-ink-2">
                Ask about {documentTitle}. Answers stay inside this document, with the pages they
                came from.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setQuestion(suggestion)}
                    className="rounded-pill border border-line bg-surface px-3 py-1.5 text-meta text-ink-2 transition-colors duration-150 hover:border-line-strong hover:text-ink"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6 pb-8 pt-6">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
              {sending && (
                <p className="text-meta text-ink-2" role="status">
                  Searching this document…
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {!replaced && (
      <Composer
        value={question}
        onChange={(value) => {
          setQuestion(value);
          if (error) setError('');
        }}
        onSubmit={() => void handleSend()}
        sending={sending}
        disabled={loading || !ready || !chatId}
        hint="Answers use this document only"
        onAddDocument={() => void openDialog('add')}
        onSwitchDocument={() => void openDialog('switch')}
        error={ready && error ? error : undefined}
      />
      )}

      <UploadDialog
        open={dialog !== null}
        mode={dialog ?? 'add'}
        documents={documents}
        loadingDocuments={loadingDocuments}
        onClose={() => setDialog(null)}
        onUploaded={(id) => {
          setDialog(null);
          router.push(`/documents/${id}`);
        }}
        onSwitch={(document) => {
          setDialog(null);
          router.push(`/documents/${document.id}`);
        }}
      />
    </div>
  );
}

export default function DocumentChatPage() {
  const [documentId, setDocumentId] = useState<string | undefined>(undefined);

  useEffect(() => {
    const segments = window.location.pathname.split('/').filter(Boolean);
    setDocumentId(segments[segments.length - 1] ?? '');
  }, []);

  return (
    <AppShell activeDocumentId={documentId}>
      <ConversationView />
    </AppShell>
  );
}
