---
name: DocChat
description: A quiet, source-grounded workspace for asking questions about PDFs.
colors:
  accent: "#405a9b"
  accent-hover: "#324a88"
  accent-soft: "#edf0f8"
  canvas: "#f7f8fa"
  surface: "#ffffff"
  surface-subtle: "#f1f3f7"
  ink: "#20232a"
  ink-muted: "#656c79"
  ink-secondary: "#3b4352"
  ink-navigation: "#596170"
  ink-suggestion: "#505867"
  ink-source: "#373d49"
  ink-citation: "#4c5565"
  line: "#e4e7ed"
  line-strong: "#d3d8e2"
  success: "#245b45"
  success-surface: "#eff7f2"
  danger: "#8e3434"
  danger-surface: "#fff3f2"
typography:
  display:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica Neue, sans-serif"
    fontSize: "clamp(26px, 3vw, 32px)"
    fontWeight: 640
    lineHeight: 1.16
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica Neue, sans-serif"
    fontSize: "clamp(23px, 3.2vw, 29px)"
    fontWeight: 620
    lineHeight: 1.22
    letterSpacing: "-0.045em"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica Neue, sans-serif"
    fontSize: "23px"
    fontWeight: 640
    lineHeight: 1.16
    letterSpacing: "-0.045em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica Neue, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica Neue, sans-serif"
    fontSize: "12px"
    fontWeight: 550
    lineHeight: 1.4
    letterSpacing: "normal"
  button:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica Neue, sans-serif"
    fontSize: "13px"
    fontWeight: 580
    lineHeight: 1.4
    letterSpacing: "normal"
  input:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica Neue, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  navigation:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica Neue, sans-serif"
    fontSize: "13px"
    fontWeight: 510
    lineHeight: 1.4
    letterSpacing: "normal"
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica Neue, sans-serif"
    fontSize: "11px"
    fontWeight: 580
    lineHeight: 1.4
    letterSpacing: "normal"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
rounded:
  sm: "7px"
  md: "10px"
  nav: "9px"
  citation: "11px"
  source: "12px"
  lg: "15px"
  xl: "17px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "34px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "0 15px"
    height: "42px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "36px"
  text-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.input}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "42px"
  navigation:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-navigation}"
    typography: "{typography.navigation}"
    rounded: "{rounded.nav}"
    padding: "8px 12px"
  suggestion-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-suggestion}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 13px"
    height: "38px"
  document-source-context:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-source}"
    typography: "{typography.label}"
    rounded: "{rounded.source}"
    padding: "8px 10px"
  citation-details:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-citation}"
    typography: "{typography.caption}"
    rounded: "{rounded.citation}"
    padding: "0 11px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: "23px 24px 24px"
---

# Design System: DocChat

## Overview

**Creative North Star: “Quiet Document Focus.”** This name describes the implemented visual direction, not a separately confirmed brand identity. The interface borrows the familiar rhythm of contemporary AI chat—one readable thread, a persistent composer, and clear source context—while keeping its own restrained, document-first expression.

Cool paper surfaces, dark ink, a muted blue signal, and native system typography keep attention on the PDF and its answers. The active document remains visible in chat, while citations expand in place so readers can verify the supporting passage without leaving the conversation. The Apple-inspired restraint requested for this work is a visual constraint only; do not reproduce Apple branding or proprietary assets.

**Key Characteristics:**
- Quiet, cool neutrals with one restrained blue accent.
- Clear hierarchy, generous whitespace, and responsive single-column reading.
- Evidence remains inspectable beside grounded answers.

## Colors

The palette pairs cool near-white surfaces with high-contrast ink; muted blue marks primary actions, focus, and source-related cues.

### Primary
- **Muted Document Blue** (`#405a9b`): Primary actions, links, focus rings, and small source accents.
- **Deep Document Blue** (`#324a88`): Hover state for primary actions.

### Neutral
- **Cool Canvas** (`#f7f8fa`): App background.
- **Paper White** (`#ffffff`): Cards, fields, and conversation surfaces.
- **Soft Mist** (`#f1f3f7`): Subtle surface and message treatments.
- **Charcoal Ink** (`#20232a`): Default text.
- **Quiet Ink** (`#656c79`): Supporting copy and metadata.
- **Secondary Ink** (`#3b4352`): Secondary controls and emphasized labels.
- **Navigation Ink** (`#596170`), **Suggestion Ink** (`#505867`), **Source Ink** (`#373d49`), and **Citation Ink** (`#4c5565`): Context-specific text for links, prompts, active-document metadata, and source disclosures.
- **Hairline** (`#e4e7ed`): Dividers and quiet borders.
- **Strong Line** (`#d3d8e2`): Field and control borders.
- **Grounded Green** (`#245b45`): Success feedback.
- **Soft Grounded Green** (`#eff7f2`): Success surface.
- **Muted Error Red** (`#8e3434`): Error feedback.
- **Soft Error Red** (`#fff3f2`): Error surface.

### Named Rules
**The Evidence-First Rule.** Blue supports navigation and interaction; citations and the active PDF—not decoration—carry the visual emphasis.

## Typography

- **Display Font:** Native system UI stack (`-apple-system`, BlinkMacSystemFont, Segoe UI, Helvetica Neue, sans-serif)
- **Body Font:** The same native system stack
- **Label/Mono Font:** System UI for labels; `ui-monospace`, SFMono-Regular, Menlo, monospace for code and model identifiers.

**Character:** Compact, crisp headings create hierarchy without importing a display face. Body text stays familiar and readable, with code kept visibly distinct.

### Hierarchy
- **Display** (640, `clamp(26px, 3vw, 32px)`, 1.16): Library page heading.
- **Headline** (620, `clamp(23px, 3.2vw, 29px)`, 1.22): Chat welcome heading.
- **Title** (640, 23px, 1.16): Active conversation heading; smaller on mobile.
- **Body** (400, 15px, 1.5): General interface copy; assistant answers use 14px with 1.72 line-height and a 68ch measure.
- **Label** (550, 12px, 1.4): Form labels and compact metadata.
- **Control text** (400–580, 11–13px): Inputs, actions, and citation summaries use compact sizing appropriate to their density.

### Named Rules
**The Native Voice Rule.** Use the system font stack; do not add a remote display font that competes with the document.

## Layout

The library and chat are centered workspaces, capped at 940px and 960px respectively. The 66px desktop header becomes 60px at the tablet breakpoint. Desktop gutters are 34px; they reduce to 20px below 720px and 15–16px on narrow phones. The upload form moves from three columns to two and then one at 720px and 520px. Chat keeps a single vertical thread with a 760px message/composer measure; its composer stays at the bottom, and the source document is placed beside the chat title on wider screens and below it on phones.

The spacing rhythm is compact but breathable: 8–16px for control internals, around 24px between grouped content, and larger page gutters for orientation. Long document titles and messages must remain contained rather than widening the page.

## Elevation & Depth

Depth is mostly tonal: white surfaces sit on the cool canvas with fine borders. Shadows are reserved for the upload panel and persistent composer, where a very light lift separates working surfaces from the page. Avoid adding floating cards or decorative shadow layers.

### Shadow Vocabulary
- **Working surface** (`0 2px 6px rgb(26 37 62 / 3%), 0 10px 28px -22px rgb(26 37 62 / 18%)`): Upload panel.
- **Persistent composer** (`0 3px 7px rgb(24 34 57 / 4%), 0 10px 30px -20px rgb(24 34 57 / 24%)`): Composer at the bottom of the chat.

## Shapes

Controls use restrained rounded rectangles: 7–10px for compact actions and fields, 15–17px for larger panels, and full pills only for suggestion prompts. Thin cool-gray borders define surfaces. Use focus outlines as a clear interaction state rather than relying on color changes alone.

## Components

### Buttons
- **Shape:** Rounded rectangles; primary controls use a 10px radius.
- **Primary:** Muted Document Blue, white text, 42px minimum height, and 15px horizontal padding.
- **Hover / Focus:** Primary hover deepens the blue and lifts 1px. Focus uses a 3px accent outline with offset; state changes remain immediate except for transform/opacity motion.
- **Secondary:** White fill with a stronger neutral border and dark secondary ink.

### Chips
- **Style:** Suggested questions use white, lightly bordered pills on desktop and rounded full-width rows on narrow mobile.
- **State:** Hover subtly lifts the prompt and adds blue emphasis.

### Cards / Containers
- **Corner Style:** 15–17px for large working surfaces; 8–12px for inner elements.
- **Background:** Paper White over Cool Canvas.
- **Shadow Strategy:** Mostly flat; the upload panel and chat composer get a subtle lift.
- **Border:** Fine neutral borders separate content without heavy card framing.
- **Internal Padding:** Around 16–24px, adapting to mobile width.

### Inputs / Fields
- **Style:** White fill, 1px Strong Line border, 10px radius, and 42px height for standard fields.
- **Focus:** Accent border and a visible 3px accent outline. Compound fields expose focus on the whole control.
- **Error / Disabled:** Error text sits on a soft red surface; disabled controls reduce opacity and expose a non-interactive cursor.

### Navigation
- **Style:** Sticky white header with a fine bottom rule, compact text links, an active neutral background, account actions, and a keyboard-visible skip link. On small screens, account email is hidden to preserve room for navigation.

### Document Chat
The active PDF is shown in a compact source-context chip. Assistant messages render readable Markdown; citations expand to show page numbers and excerpts inline. Keep the composer persistent and keep loading, retrieval, and error states distinct from the empty welcome state.

## Do's and Don'ts

### Do:
- **Do** keep the active document and cited evidence visible and easy to verify.
- **Do** preserve a single readable conversation column and a persistent composer.
- **Do** use the existing restrained blue, neutral surfaces, system typography, and accessible focus states.
- **Do** make loading, errors, empty states, and mobile layouts explicit.

### Don't:
- **Don't** imply multi-document conversations, a conversation list, or streaming; the current API does not provide them.
- **Don't** remove citations or present unsupported answers as document-grounded.
- **Don't** copy Apple branding, product names, icons, or other proprietary assets.
- **Don't** add decorative rails, external fonts, or heavy shadows that compete with the source material.
