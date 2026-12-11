'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { NavBar } from '@/components/NavBar';
import { apiFetch, getSession } from '@/lib/api';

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

export default function SettingsPage() {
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
    const session = getSession();
    if (!session) {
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
      setTestSuccess(`Model "${result.model}" is working.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Model test failed.');
    } finally {
      setTesting(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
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
    <div className="min-h-screen bg-zinc-50">
      <NavBar />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-xl px-4 py-8">
        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h1 className="text-lg font-semibold text-zinc-900">Model Provider Settings</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Configure your provider and model, test that your account supports it, and save your key securely on the server.
          </p>

          {error && (
            <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {testSuccess && (
            <div role="status" className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {testSuccess}
            </div>
          )}

          {loading ? (
            <p role="status" className="mt-6 text-sm text-zinc-500">Loading settings…</p>
          ) : saved?.configured && !editing ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm">
                <p className="text-zinc-600">
                  Provider:{' '}
                  <span className="font-semibold capitalize text-zinc-900">
                    {saved.provider}
                  </span>
                </p>
                <p className="mt-1 text-zinc-600">
                  Model:{' '}
                  <span className="font-mono text-zinc-900">{saved.model}</span>
                </p>
                <p className="mt-1 text-zinc-600">
                  Saved key:{' '}
                  <span className="font-mono text-zinc-900">••••••••{saved.last4}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={testing}
                  onClick={() => void handleTest(true)}
                  className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {testing ? 'Testing…' : 'Test saved model'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(true);
                    setTestSuccess('');
                    setError('');
                  }}
                  className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  Replace key / change model
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-700" htmlFor="provider">
                  Provider
                </label>
                <select
                  id="provider"
                  name="provider"
                  value={provider}
                  onChange={(e) => handleProviderChange(e.target.value as 'gemini' | 'openai')}
                  className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
                >
                  <option value="gemini">Gemini</option>
                  <option value="openai">OpenAI</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700" htmlFor="model">
                  Model
                </label>
                <input
                  id="model"
                  name="model"
                  type="text"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  value={model}
                  onChange={(e) => {
                    setModel(e.target.value);
                    setTestSuccess('');
                  }}
                  placeholder={`${DEFAULT_MODELS[provider]}…`}
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 font-mono text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
                />
                <p className="mt-1 text-xs text-zinc-500">
                  Default: {DEFAULT_MODELS[provider]} (e.g. gemini-3.5-flash-lite, gemini-2.5-pro, gpt-4o-mini, gpt-4o)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-700" htmlFor="apiKey">
                  API Key
                </label>
                <input
                  id="apiKey"
                  name="apiKey"
                  type="password"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setTestSuccess('');
                  }}
                  placeholder="Paste your API key…"
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-zinc-900 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={testing || !apiKey.trim()}
                  onClick={() => void handleTest(false)}
                  className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 disabled:opacity-50"
                >
                  {testing ? 'Testing…' : 'Test model'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Save key'}
                </button>
                {saved?.configured && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setApiKey('');
                      setTestSuccess('');
                      setError('');
                    }}
                    className="rounded-md border border-zinc-300 px-4 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
