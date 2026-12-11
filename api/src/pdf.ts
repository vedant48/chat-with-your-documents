import pdfParse from 'pdf-parse';

export interface PageText {
  page: number;
  text: string;
}

export interface DocumentChunk {
  page: number;
  content: string;
}

const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 100;

/** Extracts text from a PDF buffer while preserving 1-based page boundaries. */
export async function parsePdfPages(buffer: Buffer): Promise<PageText[]> {
  const pages: PageText[] = [];

  await pdfParse(Uint8Array.from(buffer) as unknown as Buffer, {
    pagerender: async (pageData) => {
      const content = await pageData.getTextContent({
        normalizeWhitespace: false,
        disableCombineTextItems: false,
      });

      let lastY: number | undefined;
      let text = '';

      for (const item of content.items) {
        const y = item.transform[5];
        if (lastY === undefined || lastY === y) {
          text += item.str;
        } else {
          text += `\n${item.str}`;
        }
        lastY = y;
      }

      const pageNumber =
        typeof pageData.pageIndex === 'number' ? pageData.pageIndex + 1 : pages.length + 1;
      const cleaned = text.replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
      pages.push({ page: pageNumber, text: cleaned });
      return cleaned;
    },
  });

  return pages.sort((a, b) => a.page - b.page);
}

/** Finds a clean split index <= end, preferring paragraph, sentence, then word boundaries. */
function findSplitIndex(text: string, start: number, targetSize: number): number {
  const maxEnd = Math.min(start + targetSize, text.length);
  const minPreferred = start + Math.floor(targetSize * 0.4);

  const paragraphIdx = text.lastIndexOf('\n\n', maxEnd);
  if (paragraphIdx >= minPreferred) {
    return paragraphIdx + 2;
  }

  const window = text.slice(start, maxEnd);
  const sentenceMatches = [...window.matchAll(/[.!?](?=\s|$)/g)];
  for (let i = sentenceMatches.length - 1; i >= 0; i--) {
    const match = sentenceMatches[i];
    if (match.index !== undefined && start + match.index + 1 >= minPreferred) {
      return start + match.index + 1;
    }
  }

  for (let i = maxEnd; i > start; i--) {
    if (/\s/.test(text[i - 1])) {
      return i;
    }
  }

  // Single token longer than targetSize: advance to the next whitespace to avoid mid-word split.
  for (let i = maxEnd; i < text.length; i++) {
    if (/\s/.test(text[i])) {
      return i;
    }
  }

  return text.length;
}

/** Computes the next chunk start with overlap aligned to a word boundary. */
function findNextStart(text: string, prevStart: number, splitAt: number, overlap: number): number {
  let nextStart = Math.max(splitAt - overlap, prevStart + 1);

  if (nextStart > 0 && nextStart < text.length && !/\s/.test(text[nextStart - 1])) {
    while (nextStart < splitAt && !/\s/.test(text[nextStart])) {
      nextStart++;
    }
  }

  while (nextStart < text.length && /\s/.test(text[nextStart])) {
    nextStart++;
  }

  return nextStart <= prevStart ? splitAt : nextStart;
}

/** Splits page text into ~800-char chunks with ~100-char overlap on clean boundaries. */
export function chunkPageText(
  text: string,
  targetSize = CHUNK_SIZE,
  overlap = CHUNK_OVERLAP,
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < trimmed.length) {
    if (trimmed.length - start <= targetSize) {
      const tail = trimmed.slice(start).trim();
      if (tail) chunks.push(tail);
      break;
    }

    const splitAt = findSplitIndex(trimmed, start, targetSize);
    const piece = trimmed.slice(start, splitAt).trim();
    if (piece) chunks.push(piece);

    if (splitAt >= trimmed.length) break;
    start = findNextStart(trimmed, start, splitAt, overlap);
  }

  return chunks;
}

/** Parses a PDF buffer and returns page-tagged chunks ready for storage. */
export async function extractPdfChunks(buffer: Buffer): Promise<DocumentChunk[]> {
  const pages = await parsePdfPages(buffer);
  const chunks: DocumentChunk[] = [];

  for (const page of pages) {
    if (!page.text) continue;
    for (const content of chunkPageText(page.text)) {
      chunks.push({ page: page.page, content });
    }
  }

  return chunks;
}
