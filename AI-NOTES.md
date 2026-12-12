# Engineering notes

What I chose, what I rejected, and what I had to fix. Written for anyone reading the code after me.

## Chunking

800 characters with 100 characters of overlap, split on paragraph, then sentence, then word boundaries.

- **Why 800.** It is roughly 150–200 words. Smaller chunks retrieve more precisely but arrive without context; larger chunks read better but the embedding blurs two or three ideas into one vector. 800 sat in the middle for policy-style documents, which is what the app is for.
- **Why overlap.** A sentence that lands across a boundary would otherwise be unreachable from either side. 100 characters is about one sentence of slack.
- **Why page-tagged.** Every chunk stores the page it came from, because a citation without a page is just a quote. `pdf-parse` is called with a custom page renderer rather than on the whole file so page boundaries survive extraction.
- **What I rejected.** Fixed token windows: they cut mid-word and mid-sentence, and the fix (a tokenizer dependency) bought nothing here. One chunk per page: fine for one-page PDFs, useless for a 40-page contract.

## Embeddings

384-dimension vectors from `gte-small`, run in a Supabase edge function.

- **Why this model.** It runs inside Supabase, so there is no second provider key, no per-query cost and no third party holding document text. 384 dimensions is small enough that an `ivfflat` index stays cheap.
- **Why the edge function and not the API.** The API already talks to Supabase; routing embeddings through the same project kept one credential boundary instead of two. Batches of 32 keep the request small enough to stay well under the function timeout.
- **What I rejected.** Calling a hosted embedding API from the API process: another key to store per user, and another place for a document's text to travel.

## Retrieval

`match_chunks(document_id, query_embedding, limit)` — cosine similarity, scoped to one document, non-superseded rows only.

- **Scoped to the document, not the user.** A user with five PDFs should not get an answer assembled from three of them. Scoping to the document being asked about is what makes "answers stay inside this document" true rather than a prompt request.
- **A similarity floor of 0.5.** Below that the passage is usually topically adjacent but not actually about the question. When nothing clears the floor the API returns "I could not find this in the document" instead of handing the model weak context and letting it improvise.
- **Citation by number.** The prompt gives the model numbered passages and asks it to cite the numbers it used. The API then maps those numbers back to chunks, so a citation can only point at a passage that was actually retrieved. That is a stronger guarantee than asking the model to quote a page number.

## What the model got wrong, and what I changed

1. **Grouped citations were being dropped.** Answers came back as "…the original payment method [1, 2]", and the citation parser only matched a single number in brackets, so the source row under the answer silently disappeared. I changed the parser to read every number inside a bracket group. The visible bug was "no sources under this answer"; the cause was a regex.
2. **Weak context produced a fake answer.** Early on, a question whose answer was not in the document still got a paragraph of plausible text, because the top passage was above the floor but not about the question. I raised the floor to 0.5 and made the no-match path explicit, so the app says it could not find the answer rather than inventing one. It is worse to be confidently wrong than to say "I don't know".
3. **Citations could point at the wrong version.** With versioning in place, retrieval had to exclude superseded documents or a v2 question could cite a v1 passage. The `superseded_at is null` filter lives in the SQL function, not in the prompt, so it cannot be talked around.
4. **A replaced document looked like a broken page.** Opening a conversation on an old version returned a bare "Document not found.", which reads as a bug. The API now distinguishes the two cases (`409 document_superseded` with the current version's id) and the page offers the current version instead.

Each of these was found by using the app against real data, not by reading the code.

## Versioning

A new upload with an existing title inserts a new document row and marks the previous one superseded. The alternative — updating rows in place — was rejected because it destroys the ability to answer "what did this document say last month", and because deleting rows on upload makes an accidental upload unrecoverable.

The cost is that a conversation belongs to a document version, so replacing a document starts a new conversation. That is honest: the old conversation is a record of what the old text said. What I did not want is the version-2 answer carrying a version-1 citation, and that is why retrieval filters on `superseded_at` rather than relying on the newest-first ordering.

## Data model

`documents → chunks`, `documents → chats`, `chats → messages`, all with `on delete cascade`, all scoped by `user_id`.

- Cascade from documents down means one delete removes the passages and the conversations; there is no orphan cleanup to remember.
- Every read filters by `user_id`, and a document or chat that belongs to someone else returns `404`, never `403`. A `403` confirms the row exists.
- Provider keys live in `api_keys`, one row per user, encrypted with AES-256-GCM using `KEY_ENCRYPTION_SECRET`. The plaintext key never leaves the server and is never returned by the API — only the last four characters.

## Deployment choices

- **Lambda instead of a container.** The account is on the free plan; Lambda, API Gateway and Amplify all fit inside it. A container service would have needed a paid upgrade.
- **Parsing in memory.** Lambda's disk is read-only apart from `/tmp`, and `/tmp` is per-instance and short-lived. Parsing the PDF from a buffer removed the problem entirely instead of working around it.
- **Static export for the web.** The front end is all client components, so an export on Amplify needs no server runtime and no GitHub OAuth connection in the console. The document id is read from the URL path, with a rewrite so `/documents/<id>` still works.
- **Known ceilings.** The 10 MB API Gateway request limit and its 29-second integration timeout are documented rather than hidden; a large PDF needs a direct-to-storage upload path, which is the next thing I would build.

## What I would do next

- Stream answers instead of returning them whole.
- Accept uploads over 10 MB by uploading straight to Supabase Storage and ingesting asynchronously.
- Keep old conversations visible read-only when their document is replaced.
- Hybrid retrieval (keyword + vector) for questions that hinge on an exact term, such as a clause number.
