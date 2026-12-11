# Project Rules

- **TypeScript everywhere**: Use TypeScript across both `web/` and `api/`.
- **Express backend**: All backend HTTP endpoints live in `api/` using Express.
- **Supabase as the only database**: Use Supabase exclusively for persistence and retrieval.
- **Server-side Supabase client only**: Never instantiate or expose a Supabase client in `web/` browser code; all Supabase access happens in `api/` using server-side credentials.
- **No extra libraries**: Do not add unapproved dependencies without explicit approval.
- **Keep every file small and explainable**: Prefer focused, readable modules with clear responsibilities.
- **Grounded answers only**: Answers must come only from retrieved context; respond with `"I don't know"` otherwise.
- **Never commit secrets**: Keep `.env`, `.env.local`, and all API keys/service role keys out of version control.

## UI conventions

The interface is a ChatGPT-style layout in Apple's visual language: a 260px sidebar of conversations, one main column, a pinned composer. Follow these rules so the next change looks like the rest of the app.

- **Tailwind only.** No component library, no CSS-in-JS, no icon package. Icons are inline SVG with `stroke="currentColor"`.
- **One button.** `components/Button.tsx` is the only button component: `primary` (filled ink, for the single main action on a screen), `secondary` (outlined, for the alternative action), `ghost` (text only, for row-level and tertiary actions), `danger` (soft red fill, for destructive). For a link that should look like a button use `buttonClass(variant, size)`. Do not hand-roll another button style.
- **One card, one field.** `card`, `field`, `label` and `hint` live in `lib/ui.ts`. Every surface uses `card`; every input, select and textarea uses `field`.
- **One type scale.** `text-meta` (14px), `text-body` (15px), `text-subhead` (17px), `text-title` (20px), `text-display` (28px). Nothing smaller than 14px, on any screen. No arbitrary font sizes.
- **One spacing rhythm.** 8px steps: 8 inside a control, 16 inside a card, 24 between sections. Use Tailwind's `2 / 4 / 6 / 8` steps, not odd values.
- **Radii and motion.** `rounded-field` (12px) for controls, `rounded-card` (16px) for surfaces, `rounded-pill` for chips and the send button. Transitions are `duration-150`.
- **Colour comes from tokens.** Never hardcode a hex value in a component. `--canvas`, `--surface`, `--surface-2`, `--ink`, `--ink-2`, `--line`, `--line-strong`, `--fill`, `--accent`, `--danger`, `--success` are defined for light and dark in `app/globals.css`. The accent is for the send button and active states only.
- **Contrast is a requirement.** Text on any surface must clear 4.5:1 in both themes. Filled buttons use `bg-ink text-canvas`, which inverts with the theme instead of breaking in one of them.
- **Base styles stay in `@layer base`.** Unlayered CSS beats every Tailwind utility, which is exactly how a filled button ends up with dark text on a dark fill. Anything that should be overridable by a utility belongs in a layer.
- **Components stay small and separate.** Sidebar, ChatMessage, SourceList, Composer, UploadDialog each own one job. Pages wire them together; they do not grow their own layout primitives.
- **API behaviour stays as documented in the README.** The UI never invents a field the API does not return; when it needs something new, add a read-only endpoint and document it.
