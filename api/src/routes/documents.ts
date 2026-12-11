import express, { type Request, type Response, Router } from 'express';
import { resolveUserId } from '../auth.js';
import { ingestDocumentChunks } from '../embeddings.js';
import { parseMultipart } from '../multipart.js';
import { extractPdfChunks } from '../pdf.js';
import { getSupabaseClient } from '../supabase.js';

export const documentsRouter = Router();

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const rawMultipart = express.raw({ type: 'multipart/form-data', limit: MAX_UPLOAD_BYTES });

documentsRouter.post('/', rawMultipart, async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const contentType = req.header('content-type') ?? '';
  if (!contentType.toLowerCase().includes('multipart/form-data') || !Buffer.isBuffer(req.body)) {
    res.status(400).json({ error: 'Request must be multipart/form-data with file and title.' });
    return;
  }

  let parsed;
  try {
    parsed = parseMultipart(req.body, contentType);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid multipart payload.' });
    return;
  }

  const file = parsed.files.file;
  const title = parsed.fields.title?.trim();

  if (!file) {
    res.status(400).json({ error: 'Missing required file field.' });
    return;
  }
  if (!title) {
    res.status(400).json({ error: 'Missing required title field.' });
    return;
  }
  if (file.mimeType !== 'application/pdf') {
    res.status(400).json({ error: 'Only application/pdf files are supported.' });
    return;
  }

  let chunks;
  try {
    chunks = await extractPdfChunks(file.buffer);
  } catch {
    res.status(400).json({ error: 'Failed to parse PDF file.' });
    return;
  }

  if (chunks.length === 0) {
    res.status(422).json({ error: 'PDF contains no extractable text.' });
    return;
  }

  const supabase = getSupabaseClient();

  const { data: existing, error: lookupError } = await supabase
    .from('documents')
    .select('id, version')
    .eq('user_id', userId)
    .eq('title', title)
    .is('superseded_at', null)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lookupError) {
    res.status(500).json({ error: lookupError.message });
    return;
  }

  const nextVersion = existing ? existing.version + 1 : 1;

  if (existing) {
    const { error: supersedeError } = await supabase
      .from('documents')
      .update({ superseded_at: new Date().toISOString() })
      .eq('id', existing.id);

    if (supersedeError) {
      res.status(500).json({ error: supersedeError.message });
      return;
    }
  }

  const { data: insertedDoc, error: insertDocError } = await supabase
    .from('documents')
    .insert({ user_id: userId, title, version: nextVersion })
    .select('id, version')
    .single();

  if (insertDocError || !insertedDoc) {
    res.status(500).json({ error: insertDocError?.message ?? 'Failed to insert document.' });
    return;
  }

  try {
    const result = await ingestDocumentChunks(insertedDoc.id, userId, chunks);
    res.status(201).json({
      id: insertedDoc.id,
      version: insertedDoc.version,
      chunkCount: result.totalChunks,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to ingest document chunks.',
    });
  }
});

documentsRouter.get('/:id/status', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const documentId = req.params.id;
  const supabase = getSupabaseClient();

  const { data: doc, error: docError } = await supabase
    .from('documents')
    .select('id')
    .eq('id', documentId)
    .eq('user_id', userId)
    .maybeSingle();

  if (docError) {
    res.status(500).json({ error: docError.message });
    return;
  }
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  const [{ count: totalChunks, error: totalErr }, { count: embeddedChunks, error: embeddedErr }] =
    await Promise.all([
      supabase
        .from('chunks')
        .select('id', { count: 'exact', head: true })
        .eq('document_id', documentId),
      supabase
        .from('chunks')
        .select('id', { count: 'exact', head: true })
        .eq('document_id', documentId)
        .not('embedding', 'is', null),
    ]);

  if (totalErr || embeddedErr) {
    res.status(500).json({ error: (totalErr ?? embeddedErr)?.message ?? 'Status query failed.' });
    return;
  }

  res.json({
    documentId,
    totalChunks: totalChunks ?? 0,
    embeddedChunks: embeddedChunks ?? 0,
  });
});

documentsRouter.get('/', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('documents')
    .select('id, title, version, created_at, chunks(count)')
    .eq('user_id', userId)
    .is('superseded_at', null)
    .order('created_at', { ascending: false });

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }

  const documents = (data ?? []).map((doc) => {
    const chunkMeta = doc.chunks as Array<{ count: number }> | undefined;
    return {
      id: doc.id,
      title: doc.title,
      version: doc.version,
      created_at: doc.created_at,
      chunkCount: chunkMeta?.[0]?.count ?? 0,
    };
  });

  res.json({ documents });
});

documentsRouter.delete('/:id', async (req: Request, res: Response) => {
  const userId = await resolveUserId(req, res);
  if (!userId) return;

  const documentId = req.params.id;
  const supabase = getSupabaseClient();

  const { data: doc, error: findError } = await supabase
    .from('documents')
    .select('id')
    .eq('id', documentId)
    .eq('user_id', userId)
    .maybeSingle();

  if (findError) {
    res.status(500).json({ error: findError.message });
    return;
  }
  if (!doc) {
    res.status(404).json({ error: 'Document not found.' });
    return;
  }

  const [{ count: chunksBefore }, { count: chatsBefore }] = await Promise.all([
    supabase
      .from('chunks')
      .select('id', { count: 'exact', head: true })
      .eq('document_id', documentId)
      .eq('user_id', userId),
    supabase
      .from('chats')
      .select('id', { count: 'exact', head: true })
      .eq('document_id', documentId)
      .eq('user_id', userId),
  ]);

  const { error: deleteError } = await supabase
    .from('documents')
    .delete()
    .eq('id', documentId)
    .eq('user_id', userId);

  if (deleteError) {
    res.status(500).json({ error: deleteError.message });
    return;
  }

  const [{ count: chunksAfter }, { count: chatsAfter }] = await Promise.all([
    supabase
      .from('chunks')
      .select('id', { count: 'exact', head: true })
      .eq('document_id', documentId),
    supabase
      .from('chats')
      .select('id', { count: 'exact', head: true })
      .eq('document_id', documentId),
  ]);

  res.json({
    deleted: true,
    id: documentId,
    deletedChunks: (chunksBefore ?? 0) - (chunksAfter ?? 0),
    deletedChats: (chatsBefore ?? 0) - (chatsAfter ?? 0),
  });
});
