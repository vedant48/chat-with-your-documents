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

  return (
    <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
      <div
        className={`max-w-[85%] rounded-lg px-4 py-2.5 text-sm leading-relaxed ${
          isUser
            ? 'bg-zinc-900 text-white'
            : isNotFound
              ? 'border border-amber-200 bg-amber-50 text-amber-900'
              : 'border border-zinc-200 bg-white text-zinc-900'
        }`}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : (
          <div className="space-y-2">
            <ReactMarkdown
              components={{
                p: ({ children }) => <p className="leading-relaxed">{children}</p>,
                strong: ({ children }) => (
                  <strong className="font-semibold text-zinc-950">{children}</strong>
                ),
                ul: ({ children }) => (
                  <ul className="list-disc space-y-1 pl-4">{children}</ul>
                ),
                ol: ({ children }) => (
                  <ol className="list-decimal space-y-1 pl-4">{children}</ol>
                ),
                li: ({ children }) => <li>{children}</li>,
                code: ({ className, children }) => {
                  const isBlock = Boolean(className);
                  return isBlock ? (
                    <code className="block overflow-x-auto rounded bg-zinc-900 p-2.5 font-mono text-xs text-zinc-100">
                      {children}
                    </code>
                  ) : (
                    <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-xs text-zinc-800">
                      {children}
                    </code>
                  );
                },
                pre: ({ children }) => <pre className="my-1">{children}</pre>,
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        )}

        {isNotFound && (
          <p className="mt-1 text-xs text-amber-700">
            No matching passages exceeded the relevance threshold.
          </p>
        )}
      </div>

      {!isUser && citations.length > 0 && (
        <div className="mt-2 max-w-[85%] space-y-1.5">
          <p className="text-xs font-medium text-zinc-500">Sources</p>
          {citations.map((c, idx) => (
            <div
              key={`${c.chunkId}-${idx}`}
              className="rounded border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700"
            >
              <span className="font-semibold text-zinc-900">
                Page {c.page ?? '?'}
              </span>
              <span className="mx-1.5 text-zinc-400">·</span>
              <span>{c.snippet}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
