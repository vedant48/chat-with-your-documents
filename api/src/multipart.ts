export interface MultipartFile {
  fieldName: string;
  filename: string;
  mimeType: string;
  buffer: Buffer;
}

export interface MultipartResult {
  fields: Record<string, string>;
  files: Record<string, MultipartFile>;
}

/** Parses a raw multipart/form-data buffer into text fields and binary files. */
export function parseMultipart(body: Buffer, contentType: string): MultipartResult {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!boundaryMatch) {
    throw new Error('Missing multipart boundary in Content-Type header.');
  }

  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const delimiter = Buffer.from(`--${boundary}`);
  const headerSeparator = Buffer.from('\r\n\r\n');

  const fields: Record<string, string> = {};
  const files: Record<string, MultipartFile> = {};

  let pos = body.indexOf(delimiter);
  while (pos !== -1) {
    const partStart = pos + delimiter.length;
    if (body.subarray(partStart, partStart + 2).equals(Buffer.from('--'))) {
      break;
    }

    const nextPos = body.indexOf(delimiter, partStart);
    if (nextPos === -1) break;

    // Skip leading CRLF after boundary and trailing CRLF before next boundary.
    const rawPart = body.subarray(partStart + 2, nextPos - 2);
    const headerEnd = rawPart.indexOf(headerSeparator);
    if (headerEnd !== -1) {
      const headerText = rawPart.subarray(0, headerEnd).toString('utf8');
      const content = rawPart.subarray(headerEnd + headerSeparator.length);

      const nameMatch = headerText.match(/name="([^"]+)"/i);
      const filenameMatch = headerText.match(/filename="([^"]*)"/i);
      const typeMatch = headerText.match(/content-type:\s*([^\r\n;]+)/i);

      if (nameMatch) {
        const fieldName = nameMatch[1];
        if (filenameMatch) {
          files[fieldName] = {
            fieldName,
            filename: filenameMatch[1],
            mimeType: (typeMatch?.[1] ?? 'application/octet-stream').trim().toLowerCase(),
            buffer: Buffer.from(
              content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength),
            ),
          };
        } else {
          fields[fieldName] = content.toString('utf8');
        }
      }
    }

    pos = nextPos;
  }

  return { fields, files };
}
