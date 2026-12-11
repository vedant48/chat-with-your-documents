import { type Request, type Response, Router } from 'express';
import { resolveUserId } from '../auth.js';
import { decryptApiKey, encryptApiKey } from '../crypto.js';
import { DEFAULT_MODELS, generateAnswer, type LlmProvider, ProviderError } from '../llm.js';
import { getSupabaseClient } from '../supabase.js';

export const settingsRouter = Router();

function parseProvider(raw: unknown): LlmProvider | null {
  const val = typeof raw === 'string' ? raw.trim() : '';
  return val === 'gemini' || val === 'openai' ? val : null;
}

settingsRouter.get('/api-key', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('api_keys')
    .select('provider, model, key_cipher')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  if (!data) {
    res.json({ configured: false });
    return;
  }

  const provider = parseProvider(data.provider) ?? 'gemini';
  const model = data.model?.trim() || DEFAULT_MODELS[provider];

  try {
    const plain = decryptApiKey(data.key_cipher);
    res.json({
      configured: true,
      provider,
      model,
      last4: plain.slice(-4),
    });
  } catch {
    res.json({ configured: true, provider, model, last4: '****' });
  }
});

settingsRouter.put('/api-key', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const provider = parseProvider(req.body?.provider);
  const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
  const modelInput = typeof req.body?.model === 'string' ? req.body.model.trim() : '';

  if (!provider) {
    res.status(400).json({ error: 'Provider must be either "gemini" or "openai".' });
    return;
  }
  if (!apiKey || apiKey.length < 8) {
    res.status(400).json({ error: 'Please enter a valid API key.' });
    return;
  }

  const model = modelInput || DEFAULT_MODELS[provider];

  let keyCipher: string;
  try {
    keyCipher = encryptApiKey(apiKey);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to encrypt API key.',
    });
    return;
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('api_keys')
    .upsert(
      { user_id: userId, provider, model, key_cipher: keyCipher },
      { onConflict: 'user_id' },
    );

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  res.json({
    configured: true,
    provider,
    model,
    last4: apiKey.slice(-4),
  });
});

settingsRouter.post('/test', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const provider = parseProvider(req.body?.provider);
  const modelInput = typeof req.body?.model === 'string' ? req.body.model.trim() : '';
  const providedKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';

  if (!provider) {
    res.status(400).json({ error: 'Provider must be either "gemini" or "openai".' });
    return;
  }

  let apiKey = providedKey;
  if (!apiKey) {
    const supabase = getSupabaseClient();
    const { data: keyRow, error: keyError } = await supabase
      .from('api_keys')
      .select('key_cipher')
      .eq('user_id', userId)
      .maybeSingle();

    if (keyError) {
      res.status(500).json({ error: keyError.message });
      return;
    }
    if (!keyRow) {
      res.status(400).json({ error: 'No API key provided or saved.' });
      return;
    }

    try {
      apiKey = decryptApiKey(keyRow.key_cipher);
    } catch {
      res.status(500).json({ error: 'Failed to decrypt stored API key.' });
      return;
    }
  }

  const resolvedModel = modelInput || DEFAULT_MODELS[provider];

  try {
    await generateAnswer({
      provider,
      apiKey,
      model: resolvedModel,
      system: 'Reply with OK.',
      messages: [{ role: 'user', content: 'OK' }],
    });

    res.json({ ok: true, provider, model: resolvedModel });
  } catch (err) {
    const message =
      err instanceof ProviderError ? err.message : 'Model verification failed.';
    res.status(502).json({ error: message });
  }
});
