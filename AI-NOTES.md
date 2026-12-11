# AI Notes

## Prompt & Review Log

| what I asked | what the AI produced | how I caught the mistake | what I changed |
| --- | --- | --- | --- |
| **Prompt 1:** Set up a TypeScript monorepo (`web/` Next.js App Router + Tailwind, `api/` Express + `tsx watch` + strict ESM `tsconfig.json`), root config/docs, `api/src/index.ts` (`/health`), and verify both apps start. | Scaffolded `web/` via `create-next-app`, `api/` (`package.json`, `tsconfig.json`, `src/index.ts`, `.env.example`), and root files (`README.md`, `.gitignore`, `AGENTS.md`, `AI-NOTES.md`). | Initial sandboxed `npm run dev` probe failed with `EACCES 127.0.0.1:4000` (sandbox blocks loopback) and `create-next-app` failed offline in sandbox. | Ran `create-next-app`, `npm install`, and live server checks (`:4000/health` -> `200 {"ok":true}`, `:3000` -> `200`) outside the sandbox; verified `tsc -p api/tsconfig.json --noEmit`. |
| **Prompt 2:** Push the monorepo to `https://github.com/vedant48/chat-with-your-documents.git`. | Staged all files and attempted to add `origin` and push `main`. | `create-next-app` had left a nested `web/.git` repo, `origin` already existed, and `origin/main` had an existing empty commit (`7484642`). | Removed `web/.git` so `web/` files commit directly, rebased local `main` onto `origin/main`, and pushed `7484642..5be2817`. |
| **Prompt 3:** Write `supabase/schema.sql` (`vector` extension, 5 tables, cascades, `superseded_at` filter, `user_id` scoping, indexes + `ivfflat`, `match_chunks`) and apply it to Supabase. | Created `supabase/schema.sql` and applied migration `init_document_chat_schema` initially to `walnut-interview` (`txrzzndjhmicajavtvwi`). | User requested a dedicated new Supabase project; also `messages` omitted `user_id` in the prompt's column list and `ivfflat` was created on an empty table. | Created new project `chat-with-your-documents` (`wllsfuxdrfjalqjctmmh`), applied `init_document_chat_schema`, added `user_id uuid not null` to `messages`, and noted `REINDEX` after initial inserts. |
| **Prompt 4:** Redesign the document chat UI around familiar AI-chat usability with an original Apple-inspired restraint, preserve API behavior, and document the implementation. | Reworked the library and document chat screens, improved source/citation presentation, and retained the document-scoped Express chat contract. | The API exposes one chat per document and returns completed answers with citations; it does not expose a conversation list or streaming response. | Kept the UI honest to that contract, added responsive/keyboard/accessibility states, and documented the screen flow and API sequence in the READMEs. |

| **Prompt 5:** Rebuild the UI as a ChatGPT-style layout in Apple's visual language (sidebar with grouped conversations, 720px conversation column, collapsible source rows, pinned composer, mobile slide-over), fix the dark-on-dark "Test saved model" button, and deploy it. | Produced `AppShell`, `Sidebar`, `ChatMessage`, `SourceList`, `Composer`, `UploadDialog`, `Button`, a token-based `globals.css`, and two read-only chat endpoints the sidebar needs. | Four things came back wrong and were caught by testing rather than by reading: the base `button { color: inherit }` rule sat outside a layer and beat every utility (the filled button rendered black on black, the exact bug I was asked to fix); the source row silently vanished whenever the model wrote `[1, 2]` because the citation regex only matched single numbers; expanding a source panel grew the thread under the composer without scrolling it into view; and the composer placeholder wrapped to two lines at 390px. | Moved base element styles into `@layer base`, taught `extractCitations` to split grouped brackets, added `scrollIntoView({ block: 'nearest' })` on open, shortened the placeholder, and made the document pill a sticky band with its own hairline. |

---

## Step-by-Step Build Documentation

### Step 1 — Monorepo Scaffolding & Startup Verification
- **Frontend (`web/`):** Initialized with `create-next-app@latest` (Next.js `16.5.1` App Router, TypeScript, Tailwind CSS, no `src/` directory, `@/*` import alias).
- **Backend (`api/`):** Configured with `"type": "module"`, strict TypeScript (`module: NodeNext`, `moduleResolution: NodeNext`), `tsx watch src/index.ts`, and only the approved packages (`express`, `cors`, `dotenv`, `pdf-parse`, `@supabase/supabase-js`, `typescript`, `tsx`, `@types/express`, `@types/cors`).
- **Health Endpoint:** Implemented `GET /health` in `api/src/index.ts` returning `{ ok: true }` on `process.env.PORT || 4000`.
- **Root Files:** Added `.gitignore`, `README.md`, `AGENTS.md`, `AI-NOTES.md`, and `api/.env.example`.
- **Checks:** `tsc --noEmit` passed; `api` returned `200 {"ok":true}` on `/health`; `web` returned `200` on `/`.

### Step 2 — GitHub Repository Setup & Push
- Removed the nested `web/.git` directory created by `create-next-app` so all frontend files are tracked in the root repository.
- Committed 26 files (`d611f51`, rebased to `5be2817`) excluding `.env`, `.env.local`, `.next`, `dist`, and `node_modules`.
- Rebased onto `origin/main` (`7484642`) and pushed `main` to `https://github.com/vedant48/chat-with-your-documents.git`.

### Step 3 — Supabase Schema & Migration (`supabase/schema.sql`)
- **Extension:** Enabled `vector` (`pgvector`) for 384-dimensional embeddings.
- **Tables:** Created `documents`, `chunks`, `chats`, `messages`, and `api_keys`, all scoped with `user_id`.
- **Integrity Rules:** Configured `on delete cascade` from `documents -> chunks`, `documents -> chats`, and `chats -> messages`.
- **Versioning & Indexes:** Added partial index `idx_documents_active` (`where superseded_at is null`), B-tree indexes on `chunks(document_id)`, `chunks(user_id)`, and `messages(chat_id)`, and an `ivfflat` cosine index (`idx_chunks_embedding_ivfflat`).
- **Search Function:** Created `match_chunks(p_document_id, p_query_embedding, p_limit)` filtering to `p_document_id` and `d.superseded_at is null`, ordered by cosine distance.
- **Deployment:** Applied as migration `init_document_chat_schema` on Supabase project `walnut-interview` (`txrzzndjhmicajavtvwi`).

### Step 4 — Document Chat Interface
- Replaced the starter document list with a responsive library that keeps PDF upload, version/passage details, deletion, and direct chat navigation.
- Redesigned the document chat as a centered, single-document conversation with the active PDF visible, a persistent keyboard-friendly composer, loading/error/empty states, and expandable cited source snippets.
- Kept chat requests and persistence on the existing Express routes; no API endpoint or database behavior changed. The interface does not invent a conversation-history list or token streaming absent from the API.
- Updated the shared navigation and account label, using the platform system font stack and a restrained blue/neutral visual system.
- Updated the root and web READMEs with screen behavior, environment setup, and the chat API sequence. `DESIGN.md` and `.impeccable/design.json` capture the implemented visual system; product and surface design records distinguish repository-inferred behavior from the user-requested visual direction.
- **Checks:** `npm --prefix web run lint` and `npm --prefix web run build`.

### Step 5 — AWS Deployment
- **API:** Express wrapped with `serverless-http` (`api/src/lambda.ts`), bundled by esbuild, deployed to Lambda behind an API Gateway REST proxy in `ap-south-1`. `pdf-parse` and `node-ensure` ship un-bundled because the pdf.js build resolves files by path at runtime; parsing happens in memory, so Lambda's read-only disk is not a problem.
- **Web:** static export of `web/` uploaded to Amplify Hosting, with one rewrite so `/documents/<id>` serves the document page.
- **Docs:** the README gained a Deployment section covering the URLs, the layout, the 10 MB request cap and the 29s gateway timeout.

### Step 6 — Chat-Style Interface Rebuild
- Replaced the top navigation with a persistent conversation sidebar, moved the library into an empty-state-first page, and rebuilt the conversation screen around a 720px column with a pinned composer.
- Added `GET /api/chats` and `DELETE /api/chats/:id`. The sidebar cannot be honest without them: a conversation list and conversation deletion had no endpoint, and deleting a document to remove a conversation would have taken the PDF with it. No existing endpoint changed shape.
- Introduced a single button component, a single card/field token set, a five-step type scale, an 8px spacing rhythm, and light/dark palettes behind `prefers-color-scheme` plus a `data-theme` override.
- Corrected four defects the rebuild exposed, listed in the log row above. The dark-on-dark button was the same class of bug as the one reported: an unlayered base rule winning over a utility.
- Verified in a real browser against the deployed build: sign-in, sidebar groups, a live question answered with a citation, the source row opened, mobile at 390px, and dark mode.

### Step 7 — Conversations on Replaced Documents
- **Reported:** opening a conversation showed "Document not found." with the document pill stuck on its placeholder.
- **Cause:** `POST /api/chats` only accepts a document whose `superseded_at` is null, but `GET /api/chats` listed every chat. A conversation on a replaced version therefore appeared in the sidebar and then failed on open. Reproduced against the deployed API: the version-1 document id answers `404 {"error":"Document not found."}`, the version-2 id answers `200`. Nothing was wrong with the static export or the id parsing.
- **Fix:** the list now joins the document and keeps only current ones, so the sidebar cannot advertise a dead link; opening a replaced document answers `409` with the superseded and current version numbers, and the page shows "This document was replaced by a newer version" with a button to the current version instead of a raw API error.
- **Checked on a 390x844 viewport against the live build:** the current version opens and answers with a citation, a question sent from the phone composer comes back grounded, and the replaced version shows the new state with no composer.
