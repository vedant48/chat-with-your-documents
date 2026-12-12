# DocChat — chat with your documents

Upload a PDF, ask questions about it, and get answers that stay inside the document with the exact pages they came from.

- **Live app:** https://main.d2kti8af7yndnl.amplifyapp.com
- **API:** https://4ti9w0e9bh.execute-api.ap-south-1.amazonaws.com/prod
- **Demo account:** `demo.docchat@example.com` (password shared with the submission, not in the repo)

The demo account already has three documents and four conversations, including a version-2 document, so the versioning behaviour can be seen without uploading anything.

## What it does

- Sign up or sign in with email and password. Each account only ever sees its own documents.
- Upload a PDF with a title. The API extracts the text, splits it into passages, embeds them and stores them in Postgres.
- Ask a question about one document. The answer is generated only from the retrieved passages of that document, and every answer carries the passages it used.
- Upload a new PDF under the same title and it becomes version 2. The old version is superseded, not deleted, and questions are answered from the current version only.
- Choose a model provider (Gemini or OpenAI) per account and keep the key encrypted on the server.

## Screenshots

**Conversation.** The document stays visible in the pill at the top, answers are plain text, and the source row under an answer expands to the passage and its page.

![Conversation](docs/screenshots/conversation.png)

**Library.** Every active document with its version, passage count and date. Superseded versions are hidden from the library but kept in the database.

![Library](docs/screenshots/library.png)

**Settings.** Provider, model and key for the signed-in account. The key is encrypted before it is stored.

![Settings](docs/screenshots/settings.png)

**Mobile.** Same app at 390px: the sidebar becomes a slide-over behind the menu button.

<img src="docs/screenshots/mobile.png" alt="Conversation on a phone" width="320" />

**Dark mode.** Follows the operating system setting; the same tokens drive both themes.

![Dark mode](docs/screenshots/dark-mode.png)

## Architecture

```text
Browser (Next.js, static export on Amplify)
   │  fetch with a Supabase access token
   ▼
API (Express on Lambda, behind API Gateway)
   ├── Supabase Auth      sign up / sign in, issues the JWT the API verifies
   ├── Supabase Postgres  documents, chunks, chats, messages, api_keys (pgvector)
   └── Supabase Edge Fn   "embed" — turns text into 384-dimension vectors
   │
   └── Gemini or OpenAI   generates the answer from the retrieved passages
```

- `web/` is a Next.js App Router app. It holds no secrets and never talks to Postgres directly; every read and write goes through the API.
- `api/` is an Express app. `api/src/app.ts` builds it, `api/src/index.ts` runs it locally, and `api/src/lambda.ts` wraps the same app with `serverless-http` for Lambda.
- Supabase is the only database. The API uses the service role key server-side; the browser only ever holds a user access token.

## How the RAG works

1. **Upload.** `POST /api/documents` accepts multipart form data (a PDF and a title), checks the type is `application/pdf`, and reads the bytes into memory. Nothing is written to disk, which is what makes Lambda workable.
2. **Parse.** `api/src/pdf.ts` runs `pdf-parse` with a custom page renderer so every passage keeps its 1-based page number. Text is re-spaced and blank lines are collapsed, because PDF extraction produces ragged whitespace.
3. **Chunk.** Each page is split into passages of about 800 characters with 100 characters of overlap. The split prefers a paragraph break, then a sentence end, then a word boundary, and never cuts a word. Overlap keeps a sentence that straddles a boundary retrievable from either side. 800 characters is roughly 150–200 words: small enough that a passage is about one idea, large enough that the embedding has something to work with.
4. **Embed.** Chunks are embedded in batches of 32 through the `embed` edge function (`gte-small`, 384 dimensions, no external API key). Vectors are stored in `chunks.embedding` as `vector(384)` with an `ivfflat` cosine index.
5. **Ask.** `POST /api/chats/:id/messages` embeds the question with the same model, then calls `match_chunks(document_id, query_embedding, limit)` — a SQL function that returns the closest passages from that document only, excluding superseded versions, ordered by cosine similarity.
6. **Answer.** Passages below a 0.5 similarity floor are dropped. If nothing clears the floor the API answers "I could not find this in the document" instead of guessing. Otherwise the model is given numbered passages and told to answer only from them and to cite the numbers it used.
7. **Cite.** The bracketed numbers in the answer (`[1]` or `[1, 2]`) are mapped back to the chunks they came from, and the API returns those chunks with their page numbers. The UI shows them as the source row under the answer.

Because retrieval is scoped to one document and the prompt forbids outside knowledge, the failure mode is "I don't know" rather than a confident wrong answer.

## Versioning

Uploading a PDF under a title that already exists inserts a **new document row** with `version = version + 1` and sets `superseded_at` on the previous one.

- The library lists only `superseded_at is null`, so it shows one card per title with the current version.
- `match_chunks` filters to non-superseded documents, so answers only ever come from the current text.
- Old chunks, chats and messages are kept. A conversation belongs to a document version, so a replaced version's conversation leaves the sidebar; opening its link directly shows "This document was replaced by a newer version" with a button to the current one instead of a dead end.
- `GET /api/chats` only returns conversations whose document is still current, and `POST /api/chats` answers `409` with `code: document_superseded`, the superseded version and the id of the current one.

## Running it locally

Requirements: Node 22+, a Supabase project with the `vector` extension, and a Gemini or OpenAI API key.

```bash
# 1. database
#    apply supabase/schema.sql to your project (SQL editor or a migration)

# 2. API
cd api
cp .env.example .env.local
# fill SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, KEY_ENCRYPTION_SECRET
npm install
npm run dev            # http://localhost:4000, GET /health -> {"ok":true}

# 3. web
cd ../web
npm install
npm run dev            # http://localhost:3000, calls the API on :4000 by default
```

`KEY_ENCRYPTION_SECRET` is any long random string. It encrypts provider keys with AES-256-GCM before they are stored, so changing it makes previously saved keys unreadable.

After signing in, open **Settings**, paste a provider key and save it — questions cannot be answered until an account has a key.

There is also `scripts/verify.sh`, which exercises versioning, deletion and cross-user isolation against a local API.

## Deployment

Both halves run on AWS in the account's Free plan, region `ap-south-1`.

- **API:** Lambda `cwyd-api` (`nodejs22.x`, 1024 MB, 29s timeout) behind an API Gateway REST API (`cwyd-api-gw`, stage `prod`) with a `/{proxy+}` route and `multipart/form-data` marked as a binary media type so uploads pass through untouched. Environment: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `KEY_ENCRYPTION_SECRET`.
- **Web:** Amplify Hosting, branch `main`, serving a static export of `web/` with one rewrite rule so `/documents/<id>` resolves to the document page.

```bash
# API bundle and deploy
cd api
npx esbuild src/lambda.ts --bundle --platform=node --target=node22 \
  --format=cjs --outfile=dist-lambda/index.cjs --external:pdf-parse
# zip index.cjs + pdf-parse + node-ensure, then update the function code

# Web
cd web
STATIC_EXPORT=1 NEXT_PUBLIC_API_URL=<api-url> npm run build:static
# upload out/ to the Amplify branch
```

`pdf-parse` and `node-ensure` ship un-bundled because the pdf.js build resolves its own files by path at runtime; a bundle-everything build fails at the first upload.

Limits that come from the hosting layer:

- API Gateway caps a request at **10 MB**, so a PDF over roughly 10 MB is rejected before it reaches the API even though the API allows 25 MB. Larger files need a direct-to-storage upload path.
- The gateway's integration timeout is **29 seconds**, so a very large PDF can time out while its passages are being embedded.

## API reference

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | liveness |
| `POST` | `/api/auth/signup` | create an account, returns an access token |
| `POST` | `/api/auth/signin` | sign in, returns an access token |
| `GET` | `/api/documents` | list the account's current documents |
| `POST` | `/api/documents` | upload a PDF (multipart: `title`, `file`) |
| `GET` | `/api/documents/:id/status` | ingestion status and passage count |
| `DELETE` | `/api/documents/:id` | delete a document with its chunks and chats |
| `GET` | `/api/chats` | conversations, current documents only |
| `POST` | `/api/chats` | get-or-create the chat for a document (`409` if replaced) |
| `GET` | `/api/chats/:id/messages` | message history with citations |
| `POST` | `/api/chats/:id/messages` | ask a question, returns the answer with citations |
| `DELETE` | `/api/chats/:id` | delete one conversation, keep the document |
| `GET` | `/api/settings/api-key` | whether a provider key is configured |
| `PUT` | `/api/settings/api-key` | save provider, model and key (encrypted) |
| `POST` | `/api/settings/test` | check a key or model with a tiny prompt |

Every `/api` route except sign-up and sign-in requires `Authorization: Bearer <supabase access token>`.

## Design system

One button component, one card and field style, a five-step type scale (14/15/17/20/28), an 8px spacing rhythm, and light/dark palettes defined as CSS variables in `web/app/globals.css`. The accent colour is used only for the send button and active states. The full token table, with measured contrast ratios, is at the top of that file; conventions for future changes are in [AGENTS.md](AGENTS.md).

## Decisions

[AI-NOTES.md](AI-NOTES.md) is the engineering log: chunking and retrieval choices, what I got wrong and changed, and why the versioning model looks the way it does.

## Repository layout

```text
api/          Express + TypeScript API (Lambda entry, routes, PDF parsing, RAG)
web/          Next.js App Router front end (sidebar, conversation, composer, sources)
supabase/     schema.sql: tables, indexes, match_chunks
docs/         screenshots
scripts/      verify.sh — versioning, deletion and isolation checks
```
