# Document Chat App

TypeScript monorepo for a document-chat application.

## Folder Layout

```text
.
├── api/                 # Express + TypeScript backend
│   ├── src/
│   │   └── index.ts
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── supabase/
│   └── schema.sql       # pgvector schema, indexes, and match_chunks RPC
├── web/                 # Next.js App Router + TypeScript + Tailwind frontend
├── DESIGN.md            # Visual design system and reusable UI guidance
├── PRODUCT.md           # Repository-inferred product behavior and constraints
├── .gitignore
├── AGENTS.md
├── AI-NOTES.md          # Step-by-step prompt & build log
└── README.md
```

## Running Both Apps

### 1. API (`api/`)

```bash
cd api
cp .env.example .env
npm install
npm run dev
```

The API server listens on `http://localhost:4000` (or `PORT` from `api/.env`) and exposes `GET /health` returning `{ ok: true }`.

### 2. Web (`web/`)

```bash
cd web
npm install
npm run dev
```

The Next.js app runs on `http://localhost:3000`.

### Using the web app

- **Sidebar:** every conversation, newest activity first, grouped Today / Yesterday / Earlier. The first line is the conversation title (the first question), the second is the document it belongs to. Hovering a row reveals delete, which asks for confirmation inline. The account chip and sign-out sit at the bottom.
- **Documents (`/`):** the library. With no documents the main area is a centred empty state with one primary "Add document" action; otherwise documents are listed as cards with version, passage count and date.
- **Conversation (`/documents/:id`):** the document sits in a pill at the top of the column, the thread is capped at 720px, user turns are right-aligned bubbles, answers are plain text with a collapsible source row underneath ("n sources", a page chip per passage, the passage text on click). The composer is pinned to the bottom, grows with the text, and holds the add/switch document menu and the send button. `Enter` sends, `Shift+Enter` adds a line.
- **Model settings (`/settings`):** choose Gemini or OpenAI, configure a model, test it, and save the key through the API. Keys stay server-side.

The web app uses `NEXT_PUBLIC_API_URL` when set; otherwise it calls `http://localhost:4000`. It never talks to Supabase from browser code.

### UI structure

```text
web/
├── app/
│   ├── layout.tsx           # html shell + metadata
│   ├── globals.css          # design tokens, base layer, answer typography
│   ├── page.tsx             # library / empty state
│   ├── documents/page.tsx   # conversation (reads the id from the URL path)
│   ├── settings/page.tsx    # provider + key
│   └── login/page.tsx       # sign in / sign up
├── components/
│   ├── AppShell.tsx         # sidebar + main column, owns the conversation list
│   ├── Sidebar.tsx          # grouped conversations, delete confirm, account
│   ├── ChatMessage.tsx      # user bubble / plain answer
│   ├── SourceList.tsx       # collapsible source row with page chips
│   ├── Composer.tsx         # growing textarea, add/switch menu, send
│   ├── UploadDialog.tsx     # "Add document" and "Switch document"
│   └── Button.tsx           # the only button: primary / secondary / ghost / danger
└── lib/
    ├── api.ts               # session storage, apiFetch, ApiError
    └── ui.ts                # card/field/label class tokens, conversation helpers
```

### Design tokens

All of it lives in `web/app/globals.css` as CSS variables, exposed to Tailwind through `@theme inline`, so utilities follow the theme and light/dark stay in step.

| token | light | dark | used for |
| --- | --- | --- | --- |
| `--canvas` | `#ffffff` | `#0b0b0c` | page background |
| `--sidebar` | `rgba(246,246,248,.86)` | `rgba(28,28,30,.86)` | translucent sidebar over a blur |
| `--surface` | `#ffffff` | `#1c1c1e` | cards, composer, dialogs |
| `--surface-2` | `#f5f5f7` | `#232326` | user bubbles, subtle fills |
| `--ink` / `--ink-2` | `#1d1d1f` / `#5f6368` | `#f5f5f7` / `#a1a1a6` | primary and secondary text |
| `--line` / `--line-strong` | 9% / 16% black | 10% / 18% white | hairlines and borders |
| `--fill` / `--fill-strong` | 10% / 18% grey | 24% / 36% grey | hover and pressed states |
| `--accent` | `#0b63ce` | `#4a9eff` | send button and active states only |
| `--danger` / `--success` | `#b3261e` / `#1f6b45` | `#ff6b60` / `#5ed49a` | destructive and confirmation text |

Type scale: `text-meta` 14/20, `text-body` 15/23, `text-subhead` 17/24, `text-title` 20/28, `text-display` 28/34. Radii: `--radius-field` 12px, `--radius-card` 16px, `--radius-pill` 999px. Spacing follows an 8px rhythm (8 inside a row, 16 inside a card, 24 between sections). Transitions are 150ms.

Contrast, measured: primary button 16.8:1 light and 18:1 dark, secondary and ghost 16.8:1 / 15.6:1, accent on canvas 5.7:1 light and 7.1:1 dark, danger 6.5:1 / 7.0:1. The accent is used only for the send button and active states, never for body text.

Dark mode follows `prefers-color-scheme`; `data-theme="dark"` or `data-theme="light"` on `<html>` forces one, which is how the dark screenshots were taken.

### Chat API flow

The Express API owns chat persistence and retrieval:

1. `POST /api/chats` accepts a `documentId` and returns the existing chat for that document or creates one. A document that a newer upload replaced answers `409` with `code: document_superseded`, the superseded version and the id of the current one, so the UI can offer the current version instead of a dead end.
2. `GET /api/chats` lists the user's conversations with the document title, message count and last activity. Only chats with at least one message, on a document that is still current, are returned, so the sidebar never links to a conversation that cannot be opened.
3. `DELETE /api/chats/:id` deletes one conversation and its messages. The document stays.
4. `GET /api/chats/:id/messages` returns its ordered message history.
5. `POST /api/chats/:id/messages` accepts a question, retrieves matching passages from the chat's document, generates a grounded answer, and returns the assistant message with page citations and snippets.

Citations are read from the bracketed numbers the answer uses, including grouped forms such as `[1, 2]`. The chat UI shows them as an expandable source row. Answers are returned complete; there is no token streaming.

## Database (`supabase/schema.sql`)

The database schema is defined in [supabase/schema.sql](supabase/schema.sql) and applied to Supabase project `chat-with-your-documents` (`wllsfuxdrfjalqjctmmh`) via migration `init_document_chat_schema`.

- **Extension:** `vector` (`pgvector`) for `vector(384)` embeddings.
- **Tables:** `documents`, `chunks`, `chats`, `messages`, `api_keys` (all user-scoped via `user_id`, with cascading deletes from `documents` down to `chunks`, `chats`, and `messages`).
- **Indexes:** Partial index on active documents (`superseded_at is null`), B-tree indexes on `chunks(document_id)`, `chunks(user_id)`, and `messages(chat_id)`, plus `ivfflat` (`vector_cosine_ops`) on `chunks(embedding)`.
- **RPC:** `match_chunks(p_document_id, p_query_embedding, p_limit)` returns matching chunks from non-superseded documents ordered by cosine similarity.

> **Note:** After inserting initial chunk embeddings into `chunks`, run `REINDEX INDEX idx_chunks_embedding_ivfflat;` so the `ivfflat` index builds centroids from actual data.

## What I tested

`scripts/verify.sh` runs three end-to-end checks against a local API with two freshly created Supabase users (`User A` and `User B`):

1. **Versioning:** Uploads `v1` (`policy is 30 days`) and `v2` (`policy is 45 days`) under the same title, confirms `v1` is superseded (`superseded_at` set, excluded from `GET /api/documents`), asks `"what is the policy"`, and verifies the answer states `45` days with citations only from `v2`.
2. **Deletion:** Deletes `v2` via `DELETE /api/documents/:id`, verifies the response returns `deletedChunks` and `deletedChats` counts, and confirms the associated chat and messages were removed by cascade (`404` on `GET /api/chats/:id/messages`).
3. **Isolation:** Verifies `User B` receives `404` (never `403`) when attempting to read status, open a chat, read messages, send a message, or delete `User A`'s document.

### How to run

Start the API (`cd api && npm run dev`), then run:

```bash
GEMINI_API_KEY="your-gemini-key" bash scripts/verify.sh
```

## Deployment

Both apps run on AWS, in the account's Free plan, region `ap-south-1`.

- **Web:** https://main.d2kti8af7yndnl.amplifyapp.com - AWS Amplify Hosting, a static export of `web/` deployed to branch `main`.
- **API:** https://4ti9w0e9bh.execute-api.ap-south-1.amazonaws.com/prod - the Express app on AWS Lambda (`cwyd-api`, `nodejs22.x`) behind an API Gateway REST API (`cwyd-api-gw`, stage `prod`).

Layout:

- `api/src/app.ts` builds the Express app, `api/src/index.ts` serves it locally, and `api/src/lambda.ts` wraps the same app with `serverless-http` for Lambda.
- The Lambda bundle is built with esbuild from `api/src/lambda.ts`. The package also ships `pdf-parse` and `node-ensure` un-bundled, because `pdf-parse`'s pdf.js build loads files by path at runtime. PDFs are parsed in memory, so nothing depends on a writable disk.
- Lambda environment variables: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `KEY_ENCRYPTION_SECRET`.
- The API Gateway route is a `/{proxy+}` proxy with `multipart/form-data` set as a binary media type, so PDF uploads reach the API untouched.

Building the web bundle for hosting:

```bash
cd web
STATIC_EXPORT=1 NEXT_PUBLIC_API_URL=<api-url> npm run build:static
```

Upload `web/out` to the Amplify branch. The hosting rule rewrites `/documents/<id>` to the `/documents/` page, which reads the id from the URL path.

Limits that come from the hosting layer:

- API Gateway caps a request at **10 MB**, so a PDF over roughly 10 MB is rejected before it reaches the API even though the API allows 25 MB. Larger uploads need a direct-to-Supabase-storage path.
- The gateway's integration timeout is **29 seconds**, so a very large PDF can time out while its chunks are being embedded.

Each user brings their own model provider key: after signing up, a user opens `/settings`, picks Gemini or OpenAI and saves their key. The API stores it encrypted with `KEY_ENCRYPTION_SECRET`, and questions cannot be answered until that key exists.

## Build Log

See [AI-NOTES.md](AI-NOTES.md) for the step-by-step log from Prompt 1 through the current state.
