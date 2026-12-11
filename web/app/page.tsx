'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell, useConversations } from '@/components/AppShell';
import { Button, buttonClass } from '@/components/Button';
import { UploadDialog } from '@/components/UploadDialog';
import { apiFetch, card, formatDate, getSession, signOutIfUnauthorized, type DocumentItem } from '@/lib/ui';

export default function LibraryPage() {
  const router = useRouter();
  const { refresh } = useConversations();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const loadDocuments = useCallback(async () => {
    try {
      const data = await apiFetch<{ documents: DocumentItem[] }>('/api/documents');
      setDocuments(data.documents);
      setError('');
    } catch (err) {
      if (signOutIfUnauthorized(err, router)) return;
      setError(err instanceof Error ? err.message : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (!getSession()) {
      router.replace('/login');
      return;
    }
    void loadDocuments();
  }, [loadDocuments, router]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (new URLSearchParams(window.location.search).get('new') === '1') {
      setDialogOpen(true);
    }
  }, []);

  async function handleDelete(document: DocumentItem) {
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/documents/${document.id}`, { method: 'DELETE' });
      setDocuments((current) => current.filter((item) => item.id !== document.id));
      setNotice(`Deleted "${document.title}".`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  return (
    <AppShell>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-[880px] px-4 py-6 sm:px-6 sm:py-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-display font-semibold text-ink">Documents</h1>
              <p className="mt-1 text-body text-ink-2">
                Add a PDF, then ask questions and follow every answer back to its page.
              </p>
            </div>
            {documents.length > 0 && (
              <Button variant="secondary" onClick={() => setDialogOpen(true)}>
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-4 stroke-current">
                  <path d="M10 4.5v11M4.5 10h11" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                Add document
              </Button>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-center justify-between gap-3 rounded-field border border-danger/30 bg-danger-soft px-3 py-2 text-meta text-danger"
            >
              <span>{error}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setLoading(true);
                  void loadDocuments();
                }}
              >
                Try again
              </Button>
            </div>
          )}

          {notice && (
            <div role="status" className="mt-4 rounded-field bg-success-soft px-3 py-2 text-meta text-success">
              {notice}
            </div>
          )}

          {loading ? (
            <p className="mt-8 text-body text-ink-2">Loading your documents…</p>
          ) : documents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center sm:py-24">
              <span
                aria-hidden="true"
                className="mb-5 flex size-14 items-center justify-center rounded-card bg-fill text-ink-2"
              >
                <svg viewBox="0 0 24 24" fill="none" className="size-7 stroke-current">
                  <path d="M7.5 3.75h6.75L19.5 9v11.25H7.5a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" strokeWidth="1.3" />
                  <path d="M14 4v5h5M9 14h6M9 17h4" strokeWidth="1.3" />
                </svg>
              </span>
              <h2 className="text-title font-semibold text-ink">Nothing here yet</h2>
              <p className="mt-2 max-w-sm text-body text-ink-2">
                Add your first PDF. It becomes a conversation you can question, with answers tied
                to the pages they came from.
              </p>
              <Button variant="primary" className="mt-6" onClick={() => setDialogOpen(true)}>
                Add document
              </Button>
            </div>
          ) : (
            <ul className="mt-6 flex flex-col gap-3">
              {documents.map((document) => (
                <li key={document.id} className={`${card} p-4`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/documents/${document.id}`}
                        className="block truncate text-subhead font-medium text-ink transition-colors duration-150 hover:text-accent"
                      >
                        {document.title}
                      </Link>
                      <p className="mt-0.5 text-meta text-ink-2">
                        Version {document.version} · {document.chunkCount} passages · Added{' '}
                        {formatDate(document.created_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/documents/${document.id}`}
                        className={buttonClass('secondary', 'sm')}
                      >
                        Open chat
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${document.title}`}
                        onClick={() => {
                          if (window.confirm(`Delete "${document.title}" and its conversation?`)) {
                            void handleDelete(document);
                          }
                        }}
                      >
                        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-4 stroke-current">
                          <path
                            d="M4.5 6h11M8 6V4.5h4V6m2.5 0-.55 9.1a1 1 0 0 1-1 .9h-5.9a1 1 0 0 1-1-.9L5.5 6m2.75 3v4m3.5-4v4"
                            strokeWidth="1.3"
                            strokeLinecap="round"
                          />
                        </svg>
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <UploadDialog
        open={dialogOpen}
        mode="add"
        documents={documents}
        loadingDocuments={false}
        onClose={() => setDialogOpen(false)}
        onUploaded={(documentId) => {
          setDialogOpen(false);
          router.push(`/documents/${documentId}`);
        }}
        onSwitch={(document) => {
          setDialogOpen(false);
          router.push(`/documents/${document.id}`);
        }}
      />
    </AppShell>
  );
}
