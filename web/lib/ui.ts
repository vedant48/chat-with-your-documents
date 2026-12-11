import { ApiError, clearSession } from '@/lib/api';

export type ClassValue = string | false | null | undefined;

export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}

/** One card style for every surface in the app. */
export const card = 'rounded-card border border-line bg-surface';

/** One field style for every input, select and textarea. */
export const field =
  'w-full rounded-field border border-line bg-surface px-3 py-2 text-body text-ink placeholder:text-ink-2 transition-colors duration-150 hover:border-line-strong focus:border-line-strong focus:outline-none';

export const label = 'text-meta font-medium text-ink';

export const hint = 'text-meta text-ink-2';

export interface Conversation {
  id: string;
  documentId: string;
  documentTitle: string;
  title: string | null;
  createdAt: string;
  lastMessageAt: string;
  messageCount: number;
}

export interface DocumentItem {
  id: string;
  title: string;
  version: number;
  chunkCount: number;
  created_at: string;
}

/**
 * A 401 means the stored Supabase token is gone (expired, or the account was
 * deleted). Drop the session and send the user back to sign in rather than
 * leaving a dead shell on screen.
 */
export function signOutIfUnauthorized(
  error: unknown,
  router: { replace: (path: string) => void },
): boolean {
  if (error instanceof ApiError && error.status === 401) {
    clearSession();
    router.replace('/login');
    return true;
  }
  return false;
}

export function conversationLabel(conversation: Conversation): string {
  return conversation.title?.trim() || conversation.documentTitle;
}

export function formatDay(value: string): 'Today' | 'Yesterday' | 'Earlier' {
  const date = new Date(value);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const time = date.getTime();
  if (time >= startOfToday) return 'Today';
  if (time >= startOfToday - 24 * 60 * 60 * 1000) return 'Yesterday';
  return 'Earlier';
}

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(value));
}

// Session helpers and the fetch wrapper live in lib/api.ts; re-exported here so
// components have a single import surface.
export { apiFetch, ApiError, clearSession, getSession, setSession, API_URL } from '@/lib/api';
export type { UserSession } from '@/lib/api';
