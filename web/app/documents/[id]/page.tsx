'use client';

import Link from 'next/link';
import { type FormEvent, Suspense, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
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

function DocumentChatInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const documentId = params.id;

  const [email, setEmail] = useState('');
  const [chatId, setChatId] = useState<string | null>(null);
  const [title, setTitle] = useState('New chat');
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    setEmail(session.email);

    async function init() {
      try {
        setError('');
        const { chat } = await apiFetch<ChatInitResponse>('/api/chats', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentId }),
        });

        setChatId(chat.id);
        setTitle(chat.title || 'New chat');

        const history = await apiFetch<MessagesResponse>(`/api/chats/${chat.id}/messages`);
        setMessages(history.messages);
        if (history.chat.title) {
          setTitle(history.chat.title);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load chat.');
      } finally {
        setLoading(false);
      }
    }

    void init();
  }, [documentId, router]);

  async function handleAsk(e: FormEvent) {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || !chatId || sending) return;

    const optimisticUser: ChatMessageData = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    setMessages((prev) => [...prev, optimisticUser]);
    setQuestion('');
    setSending(true);
    setError('');

    try {
      const { message, chatTitle } = await apiFetch<{
        message: ChatMessageData;
        chatTitle?: string | null;
      }>(
        `/api/chats/${chatId}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: trimmed }),
        },
      );
      setMessages((prev) => [...prev, message]);
      if (chatTitle) {
        setTitle(chatTitle);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get answer.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <NavBar email={email} />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <Link href="/" className="text-xs text-zinc-500 hover:text-zinc-900">
              ← Back to documents
            </Link>
            <h1 className="mt-1 text-lg font-semibold text-zinc-900">{title}</h1>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50/50 p-4">
          {loading ? (
            <p className="text-sm text-zinc-500">Loading chat history...</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-zinc-500">
              Ask a question about this document to get started.
            </p>
          ) : (
            messages.map((msg) => <ChatMessage key={msg.id} message={msg} />)
          )}

          {sending && (
            <div className="flex items-start">
              <div className="rounded-lg border border-zinc-200 bg-white px-4 py-2.5 text-sm text-zinc-500">
                Searching document and generating answer...
              </div>
            </div>
          )}
        </div>

        <form onSubmit={handleAsk} className="mt-4 flex gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about this document..."
            disabled={loading || sending || !chatId}
            className="flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || sending || !chatId || !question.trim()}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {sending ? 'Sending...' : 'Ask'}
          </button>
        </form>
      </main>
    </div>
  );
}

export default function DocumentChatPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-zinc-500">Loading chat...</div>}>
      <DocumentChatInner />
    </Suspense>
  );
}
