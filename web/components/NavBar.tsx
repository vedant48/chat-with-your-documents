'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { clearSession, getSession } from '@/lib/api';

function subscribeToSession(onChange: () => void) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

function getSessionEmail() {
  return getSession()?.email ?? '';
}

function getServerSessionEmail() {
  return '';
}

export function NavBar() {
  const router = useRouter();
  const pathname = usePathname();
  const email = useSyncExternalStore(subscribeToSession, getSessionEmail, getServerSessionEmail);

  function handleSignOut() {
    clearSession();
    router.replace('/login');
  }

  return (
    <header className="app-header">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className="app-header-inner">
        <div className="header-brand-group">
          <Link href="/" className="brand-lockup" aria-label="DocChat home" translate="no">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M7.5 3.75h6.75L19.5 9v11.25H7.5a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
                <path d="M14 4v5h5M9 13h6M9 16h4" />
              </svg>
            </span>
            <span>DocChat</span>
          </Link>
          <nav className="app-navigation" aria-label="Main navigation">
            <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}>
              Documents
            </Link>
            <Link
              href="/settings"
              aria-current={pathname === '/settings' ? 'page' : undefined}
            >
              Settings
            </Link>
          </nav>
        </div>
        <div className="header-account">
          {email && <span className="account-email" title={email}>{email}</span>}
          <button type="button" onClick={handleSignOut} className="sign-out-button">
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
