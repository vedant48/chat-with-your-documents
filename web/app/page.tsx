'use client';

import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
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

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(value));
}

export default function DocumentsPage() {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');

  const fetchDocuments = useCallback(
    () => apiFetch<{ documents: DocumentItem[] }>('/api/documents'),
    [],
  );

  const loadDocuments = useCallback(async () => {
    try {
      const data = await fetchDocuments();
      setDocuments(data.documents);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, [fetchDocuments]);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    let active = true;
    void fetchDocuments()
      .then((data) => {
        if (!active) return;
        setDocuments(data.documents);
        setError('');
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load documents.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchDocuments, router]);

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !title.trim()) return;

    setUploading(true);
    setError('');
    setNotice('');

    try {
      const form = new FormData();
      form.append('title', title.trim());
      form.append('file', file);
      await apiFetch('/api/documents', { method: 'POST', body: form });
      setTitle('');
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
      setNotice('Your PDF is ready. Open it to start a grounded chat.');
      await loadDocuments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(document: DocumentItem) {
    if (!window.confirm(`Delete "${document.title}" (v${document.version}) and all its chats?`)) {
      return;
    }

    setError('');
    setNotice('');
    try {
      const result = await apiFetch<{ deletedChunks: number; deletedChats: number }>(
        `/api/documents/${document.id}`,
        { method: 'DELETE' },
      );
      setDocuments((current) => current.filter((item) => item.id !== document.id));
      setNotice(
        `Deleted "${document.title}" with ${result.deletedChunks} chunks and ${result.deletedChats} chats.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  return (
    <div className="app-page">
      <NavBar />

      <main className="library-page" id="main-content" tabIndex={-1}>
        <div className="library-heading">
          <div>
            <h1>Your documents</h1>
            <p>Bring a PDF into focus. Ask questions and follow every answer back to its source.</p>
          </div>
          <span className="document-count">
            {documents.length} {documents.length === 1 ? 'document' : 'documents'}
          </span>
        </div>

        {error && (
          <div className="notice notice-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setError('');
                setLoading(true);
                void loadDocuments();
              }}
            >
              Try again
            </button>
          </div>
        )}
        {notice && (
          <div className="notice notice-success" role="status">
            {notice}
          </div>
        )}

        <section className="upload-panel" aria-labelledby="upload-heading">
          <div className="upload-intro">
            <div className="upload-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 15.5v3A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-3" />
              </svg>
            </div>
            <div>
              <h2 id="upload-heading">Add a PDF</h2>
              <p>Give it a name, then choose a file to make it searchable.</p>
            </div>
          </div>

          <form onSubmit={handleUpload} className="upload-form">
            <label className="field-label" htmlFor="document-title">
              Document name
              <input
                id="document-title"
                name="title"
                type="text"
                required
                autoComplete="off"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Research notes…"
                className="text-field"
              />
            </label>

            <label className="field-label" htmlFor="document-file">
              PDF file
              <span className={`file-field${file ? ' file-field-selected' : ''}`}>
                <input
                  ref={fileInput}
                  id="document-file"
                  name="file"
                  type="file"
                  required
                  accept="application/pdf"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
                <span className="file-field-name">{file?.name ?? 'Choose a PDF file'}</span>
                <span className="file-field-action">Browse</span>
              </span>
            </label>

            <button type="submit" className="button-primary upload-button" disabled={uploading}>
              {uploading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Adding PDF…
                </>
              ) : (
                'Add to library'
              )}
            </button>
          </form>
        </section>

        <section className="library-section" aria-labelledby="library-list-heading">
          <div className="section-heading">
            <div>
              <h2 id="library-list-heading">Library</h2>
              <p>Your PDFs, ready when you are.</p>
            </div>
          </div>

          {loading ? (
            <div className="library-empty" role="status">
              <span className="spinner" aria-hidden="true" />
              Loading your library…
            </div>
          ) : documents.length === 0 ? (
            <div className="library-empty library-empty-first">
              <div className="empty-file-mark" aria-hidden="true">
                <svg viewBox="0 0 40 40" fill="none">
                  <path d="M12 5.75h10l7 7v21.5H12a2 2 0 0 1-2-2v-24.5a2 2 0 0 1 2-2Z" />
                  <path d="M22 6v7h7M15 21h11M15 26h8" />
                </svg>
              </div>
              <h3>A good place to begin</h3>
              <p>Add your first PDF above. It will appear here when it&apos;s ready to explore.</p>
            </div>
          ) : (
            <ul className="document-list">
              {documents.map((document) => (
                <li className="document-row" key={document.id}>
                  <div className="document-file-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none">
                      <path d="M7.5 3.75h6.75L19.5 9v11.25H7.5a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
                      <path d="M14 4v5h5M9 14h6M9 17h4" />
                    </svg>
                  </div>
                  <div className="document-details">
                    <Link href={`/documents/${document.id}`} className="document-title">
                      {document.title}
                    </Link>
                    <p>
                      Version {document.version}
                      <span aria-hidden="true"> · </span>
                      {document.chunkCount} passages
                      <span aria-hidden="true"> · </span>
                      Added {formatDate(document.created_at)}
                    </p>
                  </div>
                  <div className="document-actions">
                    <Link href={`/documents/${document.id}`} className="button-secondary">
                      Open chat
                      <span aria-hidden="true">↗</span>
                    </Link>
                    <button
                      type="button"
                      className="icon-button delete-button"
                      aria-label={`Delete ${document.title}`}
                      onClick={() => void handleDelete(document)}
                      title="Delete document"
                    >
                      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <path d="M4.5 6h11M8 6V4.5h4V6m2.5 0-.55 9.1a1 1 0 0 1-1 .9h-5.9a1 1 0 0 1-1-.9L5.5 6m2.75 3v4m3.5-4v4" />
                      </svg>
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
