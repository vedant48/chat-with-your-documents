export type LlmProvider = 'gemini' | 'openai';

export const DEFAULT_MODELS: Record<LlmProvider, string> = {
  gemini: 'gemini-3.5-flash-lite',
  openai: 'gpt-4o-mini',
};

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface GenerateAnswerParams {
  provider: LlmProvider;
  apiKey: string;
  model?: string;
  system: string;
  messages: ChatTurn[];
}

export class ProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderError';
  }
}

const REQUEST_TIMEOUT_MS = 30_000;

async function readErrorMessage(res: Response, fallback: string, apiKey: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: { message?: string } };
    const msg = data.error?.message;
    if (msg) {
      return msg.replaceAll(apiKey, '[redacted]');
    }
  } catch {
    // ignore JSON parse errors
  }
  return fallback;
}

/** Calls either Gemini or OpenAI with a 30-second timeout and returns `{ text }`. */
export async function generateAnswer({
  provider,
  apiKey,
  model,
  system,
  messages,
}: GenerateAnswerParams): Promise<{ text: string }> {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const resolvedModel = model?.trim() || DEFAULT_MODELS[provider];

  try {
    switch (provider) {
      case 'openai': {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: resolvedModel,
            messages: [{ role: 'system', content: system }, ...messages],
          }),
        });

        if (!res.ok) {
          const detail = await readErrorMessage(
            res,
            `OpenAI request failed with status ${res.status}`,
            apiKey,
          );
          throw new ProviderError(detail);
        }

        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (!text) {
          throw new ProviderError('OpenAI returned an empty response');
        }
        return { text };
      }

      case 'gemini': {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(resolvedModel)}:generateContent`,
          {
            method: 'POST',
            signal,
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents: messages.map((m) => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: m.content }],
              })),
            }),
          },
        );

        if (!res.ok) {
          const detail = await readErrorMessage(
            res,
            `Gemini request failed with status ${res.status}`,
            apiKey,
          );
          throw new ProviderError(detail);
        }

        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim();
        if (!text) {
          throw new ProviderError('Gemini returned an empty response');
        }
        return { text };
      }

      default: {
        const exhaustiveCheck: never = provider;
        throw new ProviderError(`Unsupported provider: ${String(exhaustiveCheck)}`);
      }
    }
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    if (err instanceof Error && err.name === 'TimeoutError') {
      throw new ProviderError('Provider request timed out after 30s');
    }
    throw new ProviderError('Provider request failed');
  }
}
