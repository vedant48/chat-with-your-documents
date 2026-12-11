import ReactMarkdown from 'react-markdown';
import { SourceList, type Citation } from '@/components/SourceList';

export interface ChatMessageData {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[] | null;
}

const NOT_FOUND_TEXT = 'I could not find this in the document';

/** User turns sit in a soft bubble on the right; answers are plain text on the left. */
export function ChatMessage({ message }: { message: ChatMessageData }) {
  if (message.role === 'user') {
    return (
      <article className="flex justify-end">
        <div className="max-w-[85%] rounded-card bg-surface-2 px-4 py-2.5 text-body text-ink">
          {message.content}
        </div>
      </article>
    );
  }

  const notFound = message.content === NOT_FOUND_TEXT;

  return (
    <article className="flex gap-3">
      <span
        aria-hidden="true"
        className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-fill text-ink-2"
      >
        <svg viewBox="0 0 20 20" fill="none" className="size-4 stroke-current">
          <path d="M10 3v3.5M10 13.5V17M3 10h3.5M13.5 10H17M5 5l2.5 2.5M12.5 12.5 15 15M15 5l-2.5 2.5M7.5 12.5 5 15" strokeWidth="1.3" />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <div className="answer-copy text-body text-ink">
          <ReactMarkdown>{message.content}</ReactMarkdown>
          {notFound && (
            <p className="mt-2 text-meta text-ink-2">
              No matching passages passed the relevance threshold for this question.
            </p>
          )}
        </div>
        <SourceList citations={message.citations ?? []} />
      </div>
    </article>
  );
}
