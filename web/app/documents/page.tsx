'use client';

import Link from 'next/link';
import {
  type FormEvent,
  type KeyboardEvent,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { ChatMessage, type ChatMessageData } from '@/components/ChatMessage';
import { NavBar } from '@/components/NavBar';
import { apiFetch, getSession } from '@/lib/api';

interface ChatInitResponse {
  chat: { id: string; title: string | null };
  documentTitle?: string;
}

interface MessagesResponse {
  chat: { id: string; title: string | null };
  messages: ChatMessageData[];
}

const directionContract =
  '<!-- THESIS: Make each document question legible beside the evidence that answers it; refuse a fake conversation-history rail the API cannot support. OWN-WORLD: Quiet ink, cool paper, precise native system type, and one restrained blue signal unify every control and source. STORY: See which PDF is in scope, ask a question, then inspect the cited passage. FIRST VIEWPORT: A slim shared top bar frames a centered document header, open thread, and persistent composer at the bottom. FORM: The user-pinned familiar AI-chat pattern takes precedence over seed 890c94b2; a single vertical thread and document context keep the flow honest on desktop and mobile. -->';

function DocumentChatInner() {
  const router = useRouter();
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const [documentId, setDocumentId] = useState('');

  // The document id is the last path segment, so the page works both under the
  // /documents/:id rewrite in dev and as a static export on Amplify Hosting.
  useEffect(() => {
    const segments = window.location.pathname.split('/').filter(Boolean);
    setDocumentId(segments[segments.length - 1] ?? '');
  }, []);

  const [chatId, setChatId] = useState<string | null>(null);
  const [title, setTitle] = useState('New chat');
  const [documentTitle, setDocumentTitle] = useState('Document');
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;
    composer.style.height = 'auto';
    composer.style.height = `${Math.min(composer.scrollHeight, 150)}px`;
  }, [question]);

  useEffect(() => {
    if (!documentId) return;
    const session = getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    async function init() {
      try {
        setError('');
        const result = await apiFetch<ChatInitResponse>('/api/chats', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentId }),
        });

        setChatId(result.chat.id);
        setTitle(result.chat.title || 'New chat');
        setDocumentTitle(result.documentTitle || 'Document');

        const history = await apiFetch<MessagesResponse>(
          `/api/chats/${result.chat.id}/messages`,
        );
        setMessages(history.messages);
        setHistoryLoaded(true);
        if (history.chat.title) setTitle(history.chat.title);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load chat.');
      } finally {
        setLoading(false);
      }
    }

    void init();
  }, [documentId, router]);

  async function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || !chatId || sending) return;

    const optimisticId = `temp-${Date.now()}`;
    setMessages((current) => [
      ...current,
      { id: optimisticId, role: 'user', content: trimmed },
    ]);
    setQuestion('');
    setSending(true);
    setError('');

    try {
      const { message, chatTitle } = await apiFetch<{
        message: ChatMessageData;
        chatTitle?: string | null;
      }>(`/api/chats/${chatId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed }),
      });
      setMessages((current) => [...current, message]);
      if (chatTitle) setTitle(chatTitle);
    } catch (err) {
      setMessages((current) => current.filter((message) => message.id !== optimisticId));
      setQuestion(trimmed);
      setError(err instanceof Error ? err.message : 'Failed to get an answer. Your question is ready to retry.');
    } finally {
      setSending(false);
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  function fillSuggestion(suggestion: string) {
    setQuestion(suggestion);
    composerRef.current?.focus();
  }

  return (
    <div className="app-page chat-page">
      <span
        className="direction-contract"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: directionContract }}
      />
      <NavBar />

      <main className="chat-workspace" id="main-content" tabIndex={-1}>
        <header className="chat-context">
          <div className="chat-context-copy">
            <Link href="/" className="back-link">
              <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M12.5 4.5 7 10l5.5 5.5M7.25 10h8" />
              </svg>
              Library
            </Link>
            <h1>{title === 'New chat' ? 'Ask your document' : title}</h1>
          </div>
          <div className="source-context" title={documentTitle}>
            <span className="source-context-icon" aria-hidden="true">
              <svg viewBox="0 0 20 20" fill="none">
                <path d="M6 3.25h5.75L15.5 7v9.25H6a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 6 3.25Z" />
                <path d="M11.5 3.5V7h3.5M7.5 10h5M7.5 12.75h4" />
              </svg>
            </span>
            <span className="source-context-text">
              <span className="source-context-label">Answering from</span>
              <span className="source-context-title">{documentTitle}</span>
            </span>
            <span className="grounded-indicator" title="Answers use retrieved passages from this PDF">
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="m3.5 8.25 2.75 2.5 6.25-6" />
              </svg>
            </span>
          </div>
        </header>

        <section
          className={`chat-thread${messages.length === 0 ? ' chat-thread-empty' : ''}`}
          aria-label="Conversation"
          aria-live="polite"
          aria-busy={loading || sending}
        >
          {loading ? (
            <div className="chat-loading" role="status">
              <span className="spinner" aria-hidden="true" />
              Opening your document…
            </div>
          ) : !historyLoaded && error ? (
            <div className="chat-error-state" role="alert">
              <p>{error}</p>
              <button
                type="button"
                className="button-secondary"
                onClick={() => window.location.reload()}
              >
                Try again
              </button>
            </div>
          ) : messages.length === 0 ? (
            <div className="chat-welcome">
              <div className="welcome-mark" aria-hidden="true">
                <svg viewBox="0 0 40 40" fill="none">
                  <path d="M12 5.75h10l7 7v21.5H12a2 2 0 0 1-2-2v-24.5a2 2 0 0 1 2-2Z" />
                  <path d="M22 6v7h7M15 21h11M15 26h8" />
                  <circle cx="29.5" cy="29.5" r="6.25" />
                  <path d="m27.5 29.5 1.35 1.35 2.9-2.9" />
                </svg>
              </div>
              <h2>What would you like to understand?</h2>
              <p className="welcome-description">
                Ask a question about <strong>{documentTitle}</strong>. Answers stay grounded in this
                document, with passages you can check for yourself.
              </p>
              <div className="suggestion-list" aria-label="Suggested questions">
                {[
                  'Give me a concise summary',
                  'What are the key ideas?',
                  'Find important dates or numbers',
                ].map((suggestion) => (
                  <button
                    className="suggestion-button"
                    key={suggestion}
                    type="button"
                    onClick={() => fillSuggestion(suggestion)}
                  >
                    {suggestion}
                    <span aria-hidden="true">↗</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="message-list">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
              {sending && (
                <div className="assistant-pending" role="status">
                  <span className="assistant-avatar" aria-hidden="true">
                    <svg viewBox="0 0 20 20" fill="none">
                      <path d="M10 2.5v4M10 13.5v4M2.5 10h4m7 0h4M4.7 4.7l2.8 2.8m5 5 2.8 2.8m0-10.6-2.8 2.8m-5 5-2.8 2.8" />
                    </svg>
                  </span>
                  <span>Searching this document…</span>
                  <span className="thinking-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                </div>
              )}
            </div>
          )}
        </section>

        <div className="composer-dock">
          {error && chatId && historyLoaded && (
            <div className="notice notice-error chat-send-error" role="alert">
              <span>{error}</span>
            </div>
          )}
          <form className="composer" onSubmit={handleAsk}>
            <label className="visually-hidden" htmlFor="chat-question">
              Ask a question about {documentTitle}
            </label>
            <textarea
              ref={composerRef}
              id="chat-question"
              name="question"
              rows={1}
              autoComplete="off"
              value={question}
              onChange={(event) => {
                setQuestion(event.target.value);
                if (error) setError('');
              }}
              onKeyDown={handleComposerKeyDown}
              placeholder="Ask a question about this document…"
              disabled={loading || !historyLoaded || sending || !chatId}
            />
            <div className="composer-footer">
              <span className="composer-hint">Answers use this document only</span>
              <button
                className="send-button"
                type="submit"
                disabled={loading || !historyLoaded || sending || !chatId || !question.trim()}
                aria-label={sending ? 'Searching document' : 'Send question'}
                title="Send question"
              >
                {sending ? (
                  <span className="spinner spinner-light" aria-hidden="true" />
                ) : (
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M10 15.5V4.75m0 0L5.75 9M10 4.75 14.25 9" />
                  </svg>
                )}
              </button>
            </div>
          </form>
          <p className="composer-disclaimer">
            Press <kbd>Enter</kbd> to ask <span aria-hidden="true">·</span> <kbd>Shift</kbd>+<kbd>Enter</kbd>{' '}
            for a new line
          </p>
        </div>
      </main>
    </div>
  );
}

export default function DocumentChatPage() {
  return (
    <Suspense
      fallback={
        <div className="chat-loading chat-page-fallback" role="status">
          <span className="spinner" aria-hidden="true" />
          Loading chat…
        </div>
      }
    >
      <DocumentChatInner />
    </Suspense>
  );
}
