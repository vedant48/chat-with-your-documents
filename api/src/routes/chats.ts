import { type Request, type Response, Router } from 'express';
import { resolveUserId } from '../auth.js';
import { decryptApiKey } from '../crypto.js';
import { fetchEmbeddings, toPgVector } from '../embeddings.js';
import { type ChatTurn, generateAnswer, type LlmProvider, ProviderError } from '../llm.js';
import { getSupabaseClient } from '../supabase.js';

export const chatsRouter = Router();

interface MatchedChunk {
  id: string;
  content: string;
  page: number | null;
  similarity: number;
}

interface Citation {
  chunkId: string;
  page: number | null;
  snippet: string;
}

const MIN_SIMILARITY = 0.5;
const NO_MATCH_ANSWER = 'I could not find this in the document';

const SYSTEM_PROMPT = [
  'You are a document question-answering assistant.',
  'Answer ONLY using the numbered context blocks provided below.',
  'If the context does not contain the answer, clearly say that the document does not contain the answer (or "I don\'t know").',
  'Reference the chunk numbers you used in square brackets like [1], [2].',
].join(' ');

/**
 * Pulls the context block numbers an answer cites. Models write these as [1],
 * [2], or a grouped "[1, 2]", so every number inside a bracket pair counts.
 */
function extractCitations(answerText: string, chunks: MatchedChunk[]): Citation[] {
  const seen = new Set<number>();
  const citations: Citation[] = [];

  const cited: number[] = [];
  for (const match of answerText.matchAll(/\[([\d\s,]+)\]/g)) {
    for (const part of match[1].split(',')) {
      const value = Number(part.trim());
      if (Number.isInteger(value)) cited.push(value);
    }
  }

  for (const idx of cited) {
    if (idx >= 1 && idx <= chunks.length && !seen.has(idx)) {
      seen.add(idx);
      const chunk = chunks[idx - 1];
      citations.push({
        chunkId: chunk.id,
        page: chunk.page,
        snippet: chunk.content.slice(0, 200),
      });
    }
  }

  return citations;
}

chatsRouter.post('/', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const documentId = typeof req.body?.documentId === 'string' ? req.body.documentId.trim() : '';
  if (!documentId) {
    res.status(400).json({ error: 'Missing required documentId.' });
    return;
  }

  const supabase = getSupabaseClient();
  const { data: doc, error: docError } = await supabase
    .from('documents')
    .select('id, title')
    .eq('id', documentId)
    .eq('user_id', userId)
    .is('superseded_at', null)
    .maybeSingle();

  if (docError) {
    res.status(500).json({ error: docError.message });
    return;
  }
  if (!doc) {
    // The id may point at a version that a newer upload replaced. Say so, with
    // the version that is current, instead of a bare "not found".
    const { data: superseded } = await supabase
      .from('documents')
      .select('id, title, version, superseded_at')
      .eq('id', documentId)
      .eq('user_id', userId)
      .not('superseded_at', 'is', null)
      .maybeSingle();

    if (superseded) {
      const { data: current } = await supabase
        .from('documents')
        .select('id, version')
        .eq('user_id', userId)
        .eq('title', superseded.title)
        .is('superseded_at', null)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle();

      res.status(409).json({
        error: 'This document was replaced by a newer version.',
        code: 'document_superseded',
        supersededVersion: superseded.version,
        currentDocumentId: current?.id ?? null,
        currentVersion: current?.version ?? null,
      });
      return;
    }

    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  const { data: existingChat, error: existingErr } = await supabase
    .from('chats')
    .select('id, user_id, document_id, title, created_at')
    .eq('user_id', userId)
    .eq('document_id', documentId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingErr) {
    res.status(500).json({ error: existingErr.message });
    return;
  }
  if (existingChat) {
    res.json({ chat: existingChat, documentTitle: doc.title });
    return;
  }

  const { data: newChat, error: createErr } = await supabase
    .from('chats')
    .insert({ user_id: userId, document_id: documentId, title: null })
    .select('id, user_id, document_id, title, created_at')
    .single();

  if (createErr || !newChat) {
    res.status(500).json({ error: createErr?.message ?? 'Failed to create chat.' });
    return;
  }

  res.status(201).json({ chat: newChat, documentTitle: doc.title });
});

chatsRouter.get('/:id/messages', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const chatId = req.params.id;
  const supabase = getSupabaseClient();

  const { data: chat, error: chatError } = await supabase
    .from('chats')
    .select('id, user_id, document_id, title, created_at')
    .eq('id', chatId)
    .eq('user_id', userId)
    .maybeSingle();

  if (chatError) {
    res.status(500).json({ error: chatError.message });
    return;
  }
  if (!chat) {
    res.status(404).json({ error: 'Chat not found.' });
    return;
  }

  const { data: messages, error: msgError } = await supabase
    .from('messages')
    .select('id, chat_id, role, content, citations, created_at')
    .eq('chat_id', chatId)
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (msgError) {
    res.status(500).json({ error: msgError.message });
    return;
  }

  res.json({ chat, messages: messages ?? [] });
});

chatsRouter.post('/:id/messages', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const chatId = req.params.id;
  const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
  if (!question) {
    res.status(400).json({ error: 'Missing required question string.' });
    return;
  }

  const supabase = getSupabaseClient();

  const { data: chat, error: chatError } = await supabase
    .from('chats')
    .select('id, user_id, document_id, title')
    .eq('id', chatId)
    .eq('user_id', userId)
    .maybeSingle();

  if (chatError) {
    res.status(500).json({ error: chatError.message });
    return;
  }
  if (!chat) {
    res.status(404).json({ error: 'Chat not found.' });
    return;
  }

  let chatTitle = chat.title;
  if (!chatTitle) {
    chatTitle = question.slice(0, 80);
    await supabase
      .from('chats')
      .update({ title: chatTitle })
      .eq('id', chat.id)
      .eq('user_id', userId);
  }

  let queryEmbedding: number[];
  try {
    const [vec] = await fetchEmbeddings([question]);
    queryEmbedding = vec;
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to embed question.',
    });
    return;
  }

  const { data: matched, error: matchError } = await supabase.rpc('match_chunks', {
    p_document_id: chat.document_id,
    p_query_embedding: toPgVector(queryEmbedding),
    p_limit: 6,
  });

  if (matchError) {
    res.status(500).json({ error: matchError.message });
    return;
  }

  const chunks = (matched ?? []) as MatchedChunk[];
  const bestSimilarity = chunks.length > 0 ? Math.max(...chunks.map((c) => c.similarity)) : 0;

  if (chunks.length === 0 || bestSimilarity < MIN_SIMILARITY) {
    const { data: savedPair, error: saveError } = await supabase
      .from('messages')
      .insert([
        { chat_id: chat.id, user_id: chat.user_id, role: 'user', content: question, citations: null },
        {
          chat_id: chat.id,
          user_id: chat.user_id,
          role: 'assistant',
          content: NO_MATCH_ANSWER,
          citations: [],
        },
      ])
      .select('id, chat_id, role, content, citations, created_at');

    if (saveError || !savedPair) {
      res.status(500).json({ error: saveError?.message ?? 'Failed to save messages.' });
      return;
    }

    res.status(201).json({ message: savedPair[1], chatTitle });
    return;
  }

  const { data: keyRow, error: keyError } = await supabase
    .from('api_keys')
    .select('provider, model, key_cipher')
    .eq('user_id', chat.user_id)
    .maybeSingle();

  if (keyError) {
    res.status(500).json({ error: keyError.message });
    return;
  }
  if (!keyRow) {
    res.status(400).json({ error: 'No API key configured for this user.' });
    return;
  }

  const provider = keyRow.provider as LlmProvider;
  if (provider !== 'gemini' && provider !== 'openai') {
    res.status(400).json({ error: `Unsupported provider: ${keyRow.provider}` });
    return;
  }

  let apiKey: string;
  try {
    apiKey = decryptApiKey(keyRow.key_cipher);
  } catch {
    res.status(500).json({ error: 'Failed to decrypt stored API key.' });
    return;
  }

  const { data: recentRows, error: historyError } = await supabase
    .from('messages')
    .select('role, content')
    .eq('chat_id', chat.id)
    .order('created_at', { ascending: false })
    .limit(4);

  if (historyError) {
    res.status(500).json({ error: historyError.message });
    return;
  }

  const history: ChatTurn[] = (recentRows ?? [])
    .reverse()
    .filter((m): m is ChatTurn => m.role === 'user' || m.role === 'assistant')
    .map((m) => ({ role: m.role, content: m.content }));

  const contextBlocks = chunks
    .map((c, idx) => `[${idx + 1}] (Page ${c.page ?? '?'})\n${c.content}`)
    .join('\n\n');

  const messagesForModel: ChatTurn[] = [
    ...history,
    {
      role: 'user',
      content: `Context:\n${contextBlocks}\n\nQuestion: ${question}`,
    },
  ];

  let answerText: string;
  try {
    const result = await generateAnswer({
      provider,
      apiKey,
      model: keyRow.model ?? undefined,
      system: SYSTEM_PROMPT,
      messages: messagesForModel,
    });
    answerText = result.text;
  } catch (err) {
    const message =
      err instanceof ProviderError ? err.message : 'Upstream model provider error.';
    res.status(502).json({ error: message });
    return;
  }

  const citations = extractCitations(answerText, chunks);

  const { data: savedPair, error: saveError } = await supabase
    .from('messages')
    .insert([
      { chat_id: chat.id, user_id: chat.user_id, role: 'user', content: question, citations: null },
      {
        chat_id: chat.id,
        user_id: chat.user_id,
        role: 'assistant',
        content: answerText,
        citations,
      },
    ])
    .select('id, chat_id, role, content, citations, created_at');

  if (saveError || !savedPair) {
    res.status(500).json({ error: saveError?.message ?? 'Failed to save messages.' });
    return;
  }

  res.status(201).json({ message: savedPair[1], chatTitle });
});

interface ConversationSummary {
  id: string;
  documentId: string;
  documentTitle: string;
  title: string | null;
  createdAt: string;
  lastMessageAt: string;
  messageCount: number;
}

/**
 * Lists the user's conversations, newest activity first. A conversation is a
 * chat with at least one message, so the empty chats created by POST /api/chats
 * never show up here.
 */
chatsRouter.get('/', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const supabase = getSupabaseClient();

  const { data: chats, error: chatError } = await supabase
    .from('chats')
    .select('id, document_id, title, created_at, documents!inner(title, superseded_at)')
    .eq('user_id', userId)
    .is('documents.superseded_at', null)
    .order('created_at', { ascending: false })
    .limit(200);

  if (chatError) {
    res.status(500).json({ error: chatError.message });
    return;
  }

  const { data: messages, error: messageError } = await supabase
    .from('messages')
    .select('chat_id, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(5000);

  if (messageError) {
    res.status(500).json({ error: messageError.message });
    return;
  }

  const activity = new Map<string, { lastMessageAt: string; messageCount: number }>();
  for (const message of messages ?? []) {
    const current = activity.get(message.chat_id);
    if (current) {
      current.messageCount += 1;
    } else {
      activity.set(message.chat_id, { lastMessageAt: message.created_at, messageCount: 1 });
    }
  }

  const conversations: ConversationSummary[] = [];
  for (const chat of chats ?? []) {
    const stats = activity.get(chat.id);
    if (!stats) continue;

    const related = (chat as { documents?: { title?: string } | { title?: string }[] | null })
      .documents;
    const documentTitle = Array.isArray(related)
      ? related[0]?.title
      : related?.title;

    conversations.push({
      id: chat.id,
      documentId: chat.document_id,
      documentTitle: documentTitle ?? 'Document',
      title: chat.title,
      createdAt: chat.created_at,
      lastMessageAt: stats.lastMessageAt,
      messageCount: stats.messageCount,
    });
  }

  conversations.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));

  res.json({ conversations });
});

/** Deletes one conversation and its messages. The document itself is kept. */
chatsRouter.delete('/:id', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const supabase = getSupabaseClient();
  const chatId = req.params.id;

  const { data: chat, error: chatError } = await supabase
    .from('chats')
    .select('id')
    .eq('id', chatId)
    .eq('user_id', userId)
    .maybeSingle();

  if (chatError) {
    res.status(500).json({ error: chatError.message });
    return;
  }
  if (!chat) {
    res.status(404).json({ error: 'Chat not found.' });
    return;
  }

  const { error: messageError } = await supabase
    .from('messages')
    .delete()
    .eq('chat_id', chatId)
    .eq('user_id', userId);

  if (messageError) {
    res.status(500).json({ error: messageError.message });
    return;
  }

  const { error: deleteError } = await supabase
    .from('chats')
    .delete()
    .eq('id', chatId)
    .eq('user_id', userId);

  if (deleteError) {
    res.status(500).json({ error: deleteError.message });
    return;
  }

  res.json({ deleted: true, chatId });
});
