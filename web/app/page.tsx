'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { NavBar } from '@/components/NavBar';
import { apiFetch, getSession } from '@/lib/api';

interface DocumentItem {
  id: string;
  title: string;
  version: number;
  chunkCount: number;
  created_at: string;
}

export default function DocumentsPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string>('');
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');

  const loadDocuments = useCallback(async () => {
    try {
      setError('');
      const data = await apiFetch<{ documents: DocumentItem[] }>('/api/documents');
      setDocuments(data.documents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    setEmail(session.email);
    void loadDocuments();
  }, [loadDocuments, router]);

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file || !title.trim()) return;

    setUploading(true);
    setError('');

    try {
      const form = new FormData();
      form.append('title', title.trim());
      form.append('file', file);

      await apiFetch('/api/documents', { method: 'POST', body: form });
      setTitle('');
      setFile(null);
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(doc: DocumentItem) {
    if (!window.confirm(`Delete "${doc.title}" (v${doc.version}) and all its chats?`)) {
      return;
    }

    setError('');
    setNotice('');
    try {
      const result = await apiFetch<{ deletedChunks: number; deletedChats: number }>(
        `/api/documents/${doc.id}`,
        { method: 'DELETE' },
      );
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
      setNotice(
        `Deleted "${doc.title}" with ${result.deletedChunks} chunks and ${result.deletedChats} chats.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <NavBar email={email} />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h1 className="text-lg font-semibold text-zinc-900">Upload PDF</h1>
          <form onSubmit={handleUpload} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document title"
              className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
            />
            <input
              type="file"
              required
              accept="application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 file:mr-3 file:rounded file:border-0 file:bg-zinc-100 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-zinc-800"
            />
            <button
              type="submit"
              disabled={uploading}
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {uploading ? 'Ingesting...' : 'Upload'}
            </button>
          </form>
        </section>

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {notice && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        <section className="space-y-3">
          <h2 className="text-base font-semibold text-zinc-900">Your Documents</h2>

          {loading ? (
            <p className="text-sm text-zinc-500">Loading documents...</p>
          ) : documents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center">
              <p className="text-sm text-zinc-600">
                No documents yet. Upload your first PDF document above to start chatting.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
              {documents.map((doc) => (
                <li
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div>
                    <Link
                      href={`/documents/${doc.id}`}
                      className="text-sm font-medium text-zinc-900 hover:underline"
                    >
                      {doc.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Version {doc.version} · {doc.chunkCount} chunks
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/documents/${doc.id}`}
                      className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                    >
                      Open chat
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(doc)}
                      className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
