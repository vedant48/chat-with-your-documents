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

- **Documents (`/`):** upload a PDF with a title, then open it from your library. The library shows each document's version and ingested passage count.
- **Document chat (`/documents/:id`):** ask questions about one selected PDF. The conversation keeps that source visible, and each answer can expand its cited page snippets. Press `Enter` to ask or `Shift+Enter` for a new line.
- **Model settings (`/settings`):** choose Gemini or OpenAI, configure a model, and save the provider key through the API. Keys remain server-side.

The visual system and reusable interface guidance are documented in [DESIGN.md](DESIGN.md).

The web app uses `NEXT_PUBLIC_API_URL` when set; otherwise, it calls `http://localhost:4000`. It does not connect to Supabase from browser code.

### Chat API flow

The Express API owns chat persistence and retrieval:

1. `POST /api/chats` accepts a `documentId` and returns the existing chat for that document or creates one.
2. `GET /api/chats/:id/messages` returns its ordered message history.
3. `POST /api/chats/:id/messages` accepts a question, retrieves matching passages from the chat's document, generates a grounded answer, and returns the assistant message with page citations and snippets.

The chat UI displays the returned citations as expandable source excerpts. It does not present unrelated document history or stream answers; neither behavior is part of the current API.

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
