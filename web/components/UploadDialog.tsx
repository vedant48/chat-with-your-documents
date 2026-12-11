'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { apiFetch, type DocumentItem, field, formatDate, hint, label } from '@/lib/ui';

interface UploadDialogProps {
  open: boolean;
  mode: 'add' | 'switch';
  documents: DocumentItem[];
  loadingDocuments: boolean;
  onClose: () => void;
  onUploaded: (documentId: string) => void;
  onSwitch: (document: DocumentItem) => void;
}

/** One dialog for both "Add document" and "Switch document". */
export function UploadDialog({
  open,
  mode,
  documents,
  loadingDocuments,
  onClose,
  onUploaded,
  onSwitch,
}: UploadDialogProps) {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !title.trim() || uploading) return;

    setUploading(true);
    setError('');
    try {
      const form = new FormData();
      form.append('title', title.trim());
      form.append('file', file);
      const created = await apiFetch<{ id: string }>('/api/documents', { method: 'POST', body: form });
      setTitle('');
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
      onUploaded(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'add' ? 'Add a document' : 'Switch document'}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-card border border-line bg-surface"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-subhead font-semibold text-ink">
            {mode === 'add' ? 'Add a document' : 'Switch document'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-8 items-center justify-center rounded-full text-ink-2 transition-colors duration-150 hover:bg-fill hover:text-ink"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className="size-4 stroke-current">
              <path d="m5 5 10 10M15 5 5 15" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {mode === 'add' ? (
          <form onSubmit={handleUpload} className="flex flex-col gap-4 p-4">
            <div className="flex flex-col gap-1.5">
              <label className={label} htmlFor="dialog-title">
                Document name
              </label>
              <input
                id="dialog-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                autoComplete="off"
                placeholder="e.g. Refund policy"
                className={field}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className={label}>PDF file</span>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-field border border-line bg-surface px-3 py-2 text-meta transition-colors duration-150 hover:border-line-strong">
                <span className="truncate text-ink-2">{file?.name ?? 'Choose a PDF file'}</span>
                <span className="shrink-0 text-ink">Browse</span>
                <input
                  ref={fileInput}
                  type="file"
                  accept="application/pdf"
                  required
                  className="visually-hidden"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="rounded-field bg-danger-soft px-3 py-2 text-meta text-danger">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={uploading || !file || !title.trim()}>
                {uploading ? 'Adding…' : 'Add document'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="p-2">
            {loadingDocuments ? (
              <p className={`px-2 py-3 ${hint}`}>Loading documents…</p>
            ) : documents.length === 0 ? (
              <p className={`px-2 py-3 ${hint}`}>No documents yet. Add one to start.</p>
            ) : (
              <ul className="flex max-h-80 flex-col overflow-y-auto">
                {documents.map((document) => (
                  <li key={document.id}>
                    <button
                      type="button"
                      onClick={() => onSwitch(document)}
                      className="flex w-full flex-col items-start gap-0.5 rounded-field px-2 py-2 text-left transition-colors duration-150 hover:bg-fill"
                    >
                      <span className="text-body text-ink">{document.title}</span>
                      <span className="text-meta text-ink-2">
                        Version {document.version} · {document.chunkCount} passages ·{' '}
                        {formatDate(document.created_at)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
