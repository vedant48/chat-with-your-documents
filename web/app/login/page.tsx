'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/Button';
import { apiFetch, card, field, getSession, hint, label, setSession } from '@/lib/ui';

interface AuthResponse {
  accessToken: string;
  user: { id: string; email: string };
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (getSession()) router.replace('/');
  }, [router]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'signin' ? '/api/auth/signin' : '/api/auth/signup';
      const data = await apiFetch<AuthResponse>(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      setSession({ accessToken: data.accessToken, email: data.user.email });
      router.replace('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2 text-subhead font-semibold text-ink" translate="no">
          <span className="flex size-7 items-center justify-center rounded-[8px] bg-ink text-canvas" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none" className="size-4 stroke-current">
              <path d="M6 3.5h5l3.5 3.5v9.5H6a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1Z" strokeWidth="1.3" />
              <path d="M11 3.75V7h3.25" strokeWidth="1.3" />
            </svg>
          </span>
          DocChat
        </div>

        <div className={card + ' p-4'}>
          <h1 className="text-title font-semibold text-ink">
            {mode === 'signin' ? 'Sign in' : 'Create an account'}
          </h1>
          <p className={hint + ' mt-1'}>
            {mode === 'signin'
              ? 'Pick up where your documents left off.'
              : 'Start with an email and a password.'}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-1 rounded-field bg-fill p-1" role="tablist">
            {(['signin', 'signup'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={mode === value}
                onClick={() => {
                  setMode(value);
                  setError('');
                }}
                className={`rounded-[9px] py-1.5 text-meta font-medium transition-colors duration-150 ${
                  mode === value ? 'bg-surface text-ink' : 'text-ink-2 hover:text-ink'
                }`}
              >
                {value === 'signin' ? 'Sign in' : 'Sign up'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className={label} htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className={field}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className={label} htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 6 characters"
                className={field}
              />
            </div>

            {error && (
              <p role="alert" className="rounded-field bg-danger-soft px-3 py-2 text-meta text-danger">
                {error}
              </p>
            )}

            <Button variant="primary" type="submit" disabled={loading} className="w-full">
              {loading
                ? mode === 'signin'
                  ? 'Signing in…'
                  : 'Creating account…'
                : mode === 'signin'
                  ? 'Sign in'
                  : 'Create account'}
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}
