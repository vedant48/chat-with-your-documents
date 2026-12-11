# Web app

The frontend is a Next.js App Router application that talks to the Express API. It does not access Supabase directly.

## Getting Started

From this directory, install dependencies and start the web app:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Start the API separately from `../api`; the frontend defaults to `http://localhost:4000` and can be pointed elsewhere with `NEXT_PUBLIC_API_URL`.

## Main screens

- `/` is the document library, with PDF upload, version and passage details, and document deletion.
- `/documents/:id` is a document-scoped chat. The selected PDF remains visible while you ask questions; assistant answers render Markdown and expandable page-citation excerpts. `Enter` submits and `Shift+Enter` inserts a line break.
- `/settings` configures and tests the Gemini or OpenAI provider and model. API keys are submitted to the server and are not stored in browser code.

The chat calls `POST /api/chats`, `GET /api/chats/:id/messages`, and `POST /api/chats/:id/messages`. The API returns grounded answers and citations; this interface does not add unsupported multi-document chat or streaming behavior.

See the repository's [design system](../DESIGN.md) for shared colors, typography, responsive layout, and component guidance.

## Checks

```bash
npm run lint
npm run build
```
