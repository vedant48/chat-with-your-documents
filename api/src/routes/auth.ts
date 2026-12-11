import { type Request, type Response, Router } from 'express';
import { getSupabaseClient } from '../supabase.js';

export const authRouter = Router();

authRouter.post('/signup', async (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const supabase = getSupabaseClient();
  const { error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (createError) {
    res.status(400).json({ error: createError.message });
    return;
  }

  const { data, error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError || !data.session || !data.user) {
    res.status(400).json({ error: signInError?.message ?? 'Failed to sign in after signup.' });
    return;
  }

  res.status(201).json({
    accessToken: data.session.access_token,
    user: { id: data.user.id, email: data.user.email },
  });
});

authRouter.post('/signin', async (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error || !data.session || !data.user) {
    res.status(401).json({ error: error?.message ?? 'Invalid email or password.' });
    return;
  }

  res.json({
    accessToken: data.session.access_token,
    user: { id: data.user.id, email: data.user.email },
  });
});
