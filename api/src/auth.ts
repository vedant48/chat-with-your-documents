import type { Request, Response } from 'express';
import { getSupabaseClient } from './supabase.js';

/**
 * Resolves the authenticated user ID from `Authorization: Bearer <token>`
 * (verified via Supabase Auth) or falls back to `x-user-id` for local testing.
 */
export async function resolveUserId(req: Request, res: Response): Promise<string | null> {
  const authHeader = req.header('authorization');
  if (authHeader?.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token) {
      res.status(401).json({ error: 'Empty Bearer token.' });
      return null;
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: error?.message ?? 'Invalid or expired session.' });
      return null;
    }

    return data.user.id;
  }

  const headerUserId = req.header('x-user-id')?.trim();
  if (!headerUserId) {
    res.status(401).json({ error: 'Authentication required.' });
    return null;
  }

  return headerUserId;
}
