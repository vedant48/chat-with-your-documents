'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clearSession } from '@/lib/api';

interface NavBarProps {
  email?: string;
}

export function NavBar({ email }: NavBarProps) {
  const router = useRouter();

  function handleSignOut() {
    clearSession();
    router.replace('/login');
  }

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="text-base font-semibold text-zinc-900">
            DocChat
          </Link>
          <nav className="flex items-center gap-4 text-sm text-zinc-600">
            <Link href="/" className="hover:text-zinc-900">
              Documents
            </Link>
            <Link href="/settings" className="hover:text-zinc-900">
              Settings
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {email && <span className="hidden text-zinc-500 sm:inline">{email}</span>}
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-md border border-zinc-300 px-3 py-1 text-zinc-700 hover:bg-zinc-50"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
