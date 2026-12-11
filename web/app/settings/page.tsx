'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/Button';
import { apiFetch, card, field, getSession, hint, label, signOutIfUnauthorized } from '@/lib/ui';

const DEFAULT_MODELS: Record<'gemini' | 'openai', string> = {
  gemini: 'gemini-3.5-flash-lite',
  openai: 'gpt-4o-mini',
};

interface ApiKeyStatus {
  configured: boolean;
  provider?: 'gemini' | 'openai';
  model?: string;
  last4?: string;
}

function SettingsContent() {
  const router = useRouter();
  const [provider, setProvider] = useState<'gemini' | 'openai'>('gemini');
  const [model, setModel] = useState(DEFAULT_MODELS.gemini);
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState<ApiKeyStatus | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testSuccess, setTestSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!getSession()) {
      router.replace('/login');
      return;
    }
    async function loadKey() {
      try {
        const status = await apiFetch<ApiKeyStatus>('/api/settings/api-key');
        setSaved(status);
        if (status.provider) {
          setProvider(status.provider);
          setModel(status.model || DEFAULT_MODELS[status.provider]);
        }
        setEditing(!status.configured);
      } catch (err) {
        if (signOutIfUnauthorized(err, router)) return;
        setError(err instanceof Error ? err.message : 'Failed to load settings.');
        setEditing(true);
      } finally {
        setLoading(false);
      }
    }
    void loadKey();
  }, [router]);

  function handleProviderChange(next: 'gemini' | 'openai') {
    setProvider(next);
    setModel(DEFAULT_MODELS[next]);
    setTestSuccess('');
    setError('');
  }

  async function handleTest(useSavedKey: boolean) {
    setError('');
    setTestSuccess('');
    setTesting(true);
    try {
      const targetProvider = useSavedKey && saved?.provider ? saved.provider : provider;
      const targetModel = useSavedKey && saved?.model ? saved.model : model;
      const result = await apiFetch<{ ok: boolean; model: string }>('/api/settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: targetProvider,
          model: targetModel,
          apiKey: useSavedKey ? undefined : apiKey,
        }),
      });
      setTestSuccess(`Model "${result.model}" answered correctly.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Model test failed.');
    } finally {
      setTesting(false);
    }
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setError('');
    setTestSuccess('');
    setSaving(true);
    try {
      const result = await apiFetch<ApiKeyStatus>('/api/settings/api-key', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, model, apiKey }),
      });
      setSaved(result);
      setApiKey('');
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save API key.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[720px] px-4 py-6 sm:px-6 sm:py-10">
        <h1 className="text-display font-semibold text-ink">Settings</h1>
        <p className="mt-1 text-body text-ink-2">
          Choose the model provider, check that your key works, and keep it encrypted on the server.
        </p>

        {error && (
          <div role="alert" className="mt-6 rounded-field border border-danger/30 bg-danger-soft px-3 py-2 text-meta text-danger">
            {error}
          </div>
        )}
        {testSuccess && (
          <div role="status" className="mt-6 rounded-field bg-success-soft px-3 py-2 text-meta text-success">
            {testSuccess}
          </div>
        )}

        <section className={card + ' mt-6 p-4'}>
          {loading ? (
            <p className={hint}>Loading settings…</p>
          ) : saved?.configured && !editing ? (
            <div className="flex flex-col gap-4">
              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <dt className={hint}>Provider</dt>
                  <dd className="text-body capitalize text-ink">{saved.provider}</dd>
                </div>
                <div>
                  <dt className={hint}>Model</dt>
                  <dd className="text-body text-ink">{saved.model}</dd>
                </div>
                <div>
                  <dt className={hint}>Key</dt>
                  <dd className="text-body text-ink">••••••••{saved.last4}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" disabled={testing} onClick={() => void handleTest(true)}>
                  {testing ? 'Testing…' : 'Test saved model'}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setEditing(true);
                    setTestSuccess('');
                    setError('');
                  }}
                >
                  Replace key
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className={label} htmlFor="provider">
                  Provider
                </label>
                <select
                  id="provider"
                  value={provider}
                  onChange={(event) => handleProviderChange(event.target.value as 'gemini' | 'openai')}
                  className={field}
                >
                  <option value="gemini">Gemini</option>
                  <option value="openai">OpenAI</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className={label} htmlFor="model">
                  Model
                </label>
                <input
                  id="model"
                  value={model}
                  onChange={(event) => {
                    setModel(event.target.value);
                    setTestSuccess('');
                  }}
                  required
                  autoComplete="off"
                  spellCheck={false}
                  className={field}
                />
                <p className={hint}>Default: {DEFAULT_MODELS[provider]}</p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className={label} htmlFor="apiKey">
                  API key
                </label>
                <input
                  id="apiKey"
                  type="password"
                  value={apiKey}
                  onChange={(event) => {
                    setApiKey(event.target.value);
                    setTestSuccess('');
                  }}
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Paste your key"
                  className={field}
                />
                <p className={hint}>Stored encrypted with your server-side encryption secret.</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? 'Saving…' : 'Save key'}
                </Button>
                <Button
                  variant="secondary"
                  disabled={testing || !apiKey.trim()}
                  onClick={() => void handleTest(false)}
                >
                  {testing ? 'Testing…' : 'Test key'}
                </Button>
                {saved?.configured && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setEditing(false);
                      setApiKey('');
                      setTestSuccess('');
                      setError('');
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AppShell>
      <SettingsContent />
    </AppShell>
  );
}
