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

## Build Log

See [AI-NOTES.md](AI-NOTES.md) for the step-by-step log from Prompt 1 through the current state.
