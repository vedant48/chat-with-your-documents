# Project Rules

- **TypeScript everywhere**: Use TypeScript across both `web/` and `api/`.
- **Express backend**: All backend HTTP endpoints live in `api/` using Express.
- **Supabase as the only database**: Use Supabase exclusively for persistence and retrieval.
- **Server-side Supabase client only**: Never instantiate or expose a Supabase client in `web/` browser code; all Supabase access happens in `api/` using server-side credentials.
- **No extra libraries**: Do not add unapproved dependencies without explicit approval.
- **Keep every file small and explainable**: Prefer focused, readable modules with clear responsibilities.
- **Grounded answers only**: Answers must come only from retrieved context; respond with `"I don't know"` otherwise.
- **Never commit secrets**: Keep `.env`, `.env.local`, and all API keys/service role keys out of version control.
