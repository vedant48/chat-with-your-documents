import type { DocumentChunk } from './pdf.js';
import { getSupabaseClient } from './supabase.js';

const EMBED_BATCH_SIZE = 32;

/** Formats a numeric vector as a pgvector literal string: [0.1,0.2,...]. */
export function toPgVector(values: number[]): string {
  return `[${values.join(',')}]`;
}

/** Calls the Supabase `embed` Edge Function for up to 32 strings. */
export async function fetchEmbeddings(input: string[]): Promise<number[][]> {
  const supabaseUrl = process.env.SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error('SUPABASE_URL must be set in environment');
  }

  const res = await fetch(`${supabaseUrl}/functions/v1/embed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Embed function failed (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { embeddings?: number[][] };
  if (!Array.isArray(data.embeddings) || data.embeddings.length !== input.length) {
    throw new Error('Embed function returned mismatched embedding count');
  }

  return data.embeddings;
}

/**
 * Idempotently inserts chunks for a document (skipping insert if chunks already exist)
 * and embeds any chunks whose `embedding` column is still null.
 */
export async function ingestDocumentChunks(
  documentId: string,
  userId: string,
  chunks: DocumentChunk[],
): Promise<{ totalChunks: number; embeddedChunks: number }> {
  const supabase = getSupabaseClient();

  const { count: existingCount, error: countError } = await supabase
    .from('chunks')
    .select('id', { count: 'exact', head: true })
    .eq('document_id', documentId);

  if (countError) {
    throw new Error(countError.message);
  }

  if ((existingCount ?? 0) === 0 && chunks.length > 0) {
    const chunkRows = chunks.map((chunk) => ({
      document_id: documentId,
      user_id: userId,
      content: chunk.content,
      page: chunk.page,
      embedding: null,
    }));

    const { error: insertError } = await supabase.from('chunks').insert(chunkRows);
    if (insertError) {
      throw new Error(insertError.message);
    }
  }

  return embedPendingChunks(documentId);
}

/** Embeds all chunks for a document where `embedding` is null in batches of 32. */
export async function embedPendingChunks(
  documentId: string,
): Promise<{ totalChunks: number; embeddedChunks: number }> {
  const supabase = getSupabaseClient();

  const { data: pending, error: fetchError } = await supabase
    .from('chunks')
    .select('id, content')
    .eq('document_id', documentId)
    .is('embedding', null)
    .order('created_at', { ascending: true });

  if (fetchError) {
    throw new Error(fetchError.message);
  }

  const rows = pending ?? [];
  let embeddedNow = 0;

  for (let i = 0; i < rows.length; i += EMBED_BATCH_SIZE) {
    const batch = rows.slice(i, i + EMBED_BATCH_SIZE);
    const batchNumber = Math.floor(i / EMBED_BATCH_SIZE) + 1;
    const startedAt = Date.now();

    const embeddings = await fetchEmbeddings(batch.map((row) => row.content));

    await Promise.all(
      batch.map(async (row, idx) => {
        const { error: updateError } = await supabase
          .from('chunks')
          .update({ embedding: toPgVector(embeddings[idx]) })
          .eq('id', row.id);

        if (updateError) {
          throw new Error(updateError.message);
        }
      }),
    );

    embeddedNow += batch.length;
    console.log(
      `[embed] document=${documentId} batch=${batchNumber} size=${batch.length} duration=${Date.now() - startedAt}ms`,
    );
  }

  const { count: totalCount } = await supabase
    .from('chunks')
    .select('id', { count: 'exact', head: true })
    .eq('document_id', documentId);

  return {
    totalChunks: totalCount ?? embeddedNow,
    embeddedChunks: embeddedNow,
  };
}
