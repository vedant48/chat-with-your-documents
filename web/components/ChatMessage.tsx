import ReactMarkdown from 'react-markdown';

export interface Citation {
  chunkId: string;
  page: number | null;
  snippet: string;
}

export interface ChatMessageData {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[] | null;
}

const NOT_FOUND_TEXT = 'I could not find this in the document';

export function ChatMessage({ message }: { message: ChatMessageData }) {
  const isUser = message.role === 'user';
  const isNotFound = !isUser && message.content === NOT_FOUND_TEXT;
  const citations = message.citations ?? [];

  if (isUser) {
    return (
      <article className="message message-user">
        <p>{message.content}</p>
      </article>
    );
  }

  return (
    <article className="message message-assistant">
      <div className="assistant-avatar" aria-hidden="true">
        <svg viewBox="0 0 20 20" fill="none">
          <path d="M10 2.5v4M10 13.5v4M2.5 10h4m7 0h4M4.7 4.7l2.8 2.8m5 5 2.8 2.8m0-10.6-2.8 2.8m-5 5-2.8 2.8" />
        </svg>
      </div>
      <div className="assistant-message-body">
        <div className="assistant-byline">
          <span translate="no">DocChat</span>
          <span className="byline-separator" aria-hidden="true">·</span>
          <span>Grounded answer</span>
        </div>
        <div className={`assistant-copy${isNotFound ? ' answer-not-found' : ''}`}>
          <ReactMarkdown
            components={{
              p: ({ children }) => <p>{children}</p>,
              strong: ({ children }) => <strong>{children}</strong>,
              ul: ({ children }) => <ul>{children}</ul>,
              ol: ({ children }) => <ol>{children}</ol>,
              li: ({ children }) => <li>{children}</li>,
              blockquote: ({ children }) => <blockquote>{children}</blockquote>,
              code: ({ className, children }) =>
                className ? (
                  <code className="code-block">{children}</code>
                ) : (
                  <code className="inline-code">{children}</code>
                ),
              pre: ({ children }) => <pre>{children}</pre>,
            }}
          >
            {message.content}
          </ReactMarkdown>
          {isNotFound && (
            <p className="not-found-note">
              No matching passages exceeded the relevance threshold.
            </p>
          )}
        </div>

        {citations.length > 0 && (
          <details className="citation-details">
            <summary>
              <span className="citation-summary-icon" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none">
                  <path d="M4.75 2.5h4.5l3 3v7.25h-7.5a1 1 0 0 1-1-1v-8.25a1 1 0 0 1 1-1Z" />
                  <path d="M9 2.75v3h3M6 8.5h4.5M6 10.75h3" />
                </svg>
              </span>
              <span>{citations.length} {citations.length === 1 ? 'source' : 'sources'}</span>
              <span className="citation-summary-pages">
                {citations.map((citation) => `p. ${citation.page ?? '?'}`).join(' · ')}
              </span>
              <svg className="citation-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="m4 6 4 4 4-4" />
              </svg>
            </summary>
            <div className="citation-list">
              {citations.map((citation, index) => (
                <figure className="citation" key={`${citation.chunkId}-${index}`}>
                  <figcaption>
                    <span>Source {index + 1}</span>
                    <span className="citation-page">Page {citation.page ?? 'not specified'}</span>
                  </figcaption>
                  <blockquote>{citation.snippet}</blockquote>
                </figure>
              ))}
            </div>
          </details>
        )}
      </div>
    </article>
  );
}
