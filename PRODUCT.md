# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Inferred from the implemented workflows: people who have PDFs and want to ask questions about their contents.

## Product Purpose

The web app lets signed-in users upload PDFs, ask questions grounded in retrieved document passages, and review cited source snippets.

## Positioning

No distinct market position has been confirmed. The implemented product combines PDF ingestion, passage retrieval, generated answers, and page-level citations.

## Operating Context

Users sign in, upload and manage PDFs, configure an AI provider and API key, then open a document chat. A chat is associated with one document.

## Capabilities and Constraints

- The frontend is a Next.js web app; HTTP endpoints are implemented by the Express API.
- Supabase is used by the API for persistence and retrieval; the browser frontend communicates with the API.
- Chat answers are constrained to retrieved document context. When matching passages are unavailable, the API returns that it could not find the answer in the document.
- Answers may include citations with page numbers and snippets. The API supports Gemini and OpenAI provider settings.
- The backend, rather than the frontend, stores provider API keys.
- No multi-document chat, general-purpose web search, or streaming answer behavior is established by the current implementation.

## Brand Commitments

The user requested familiar AI-chat usability with an original, Apple-inspired sense of restraint, typography, spacing, and craft. Do not copy proprietary branding or assets.

## Evidence on Hand

- Repository workflows and setup: `README.md`.
- Chat retrieval, answer grounding, and citations: `api/src/routes/chats.ts`.
- Current document and chat routes: `web/app/page.tsx` and `web/app/documents/[id]/page.tsx`.
- This product record is inferred from repository behavior and the user's stated design brief; the audience and market position have not been independently confirmed.

## Product Principles

- Keep answers grounded in retrieved document context.
- Make the cited source material easy to inspect.
- Preserve the existing account, document, settings, and chat workflows.
- Treat the user-requested Apple-inspired direction as a visual constraint, not permission to imitate proprietary assets.
