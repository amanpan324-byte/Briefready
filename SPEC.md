# BriefReady MVP

## Product
BriefReady is a cinematic dark AI workspace that turns vague project ideas into structured, shareable project briefs.

## Key flows
- Public landing page with feature carousels, workflow explainer, FAQ, sample testimonial copy, and responsive navigation
- Emergent-managed Clerk authentication with email/password and Google sign-in at `/sign-in` and `/sign-up`
- Protected workspace at `/app`: project stats, recent/approved carousels, templates, responsive sidebar, theme toggle
- Three-step brief creator at `/projects/new`, persisted to MongoDB via `/api/projects`
- Brief editor at `/projects/:id` with save, approve, PDF export, activity timeline, and share-link creation
- AI Studio at `/ai-studio` with persisted chat history and streamed LLM responses via `/api/ai/chat`; "Add suggestion to brief" appends an assistant reply to the selected project's Scope of work
- Navbar search (Enter) opens `/projects?search=…` filtered by title/category; Templates page has a client-side filter
- Public read-only share page at `/share/:token`
- Templates library, profile, settings, notifications, and supporting navigation pages

## Data model
- `projects`: user-scoped project metadata, brief sections, status, progress, timestamps, optional share token
- `activity`: user-scoped project activity records
- `chat_messages`: user-scoped persistent AI Studio messages
- templates are server-served product templates from `backend/routers/templates.py`

## Auth and roles
Clerk owns identity and sessions. App APIs requiring workspace data use the verified Clerk session token through `require_user`. There are no seeded accounts, admin roles, or demo passwords.

## AI
AI Studio uses the Emergent Universal LLM key and OpenAI `gpt-5.6-terra` through `emergentintegrations` (`backend/routers/ai.py`). Replies stream over SSE as `delta` events and end with exactly one of `done` (the user message and the reply are then saved together) or `error` (a clear message; nothing is saved). The server also emits `error` for a missing key, a 120s timeout, an exception, or an empty answer. The frontend shows an error bubble with "Try again" for these, for network/HTTP failures, and for a stream that ends without `done`. Never a blank reply.
- Fixed-height chat window that auto-scrolls to the newest message; replies render as Markdown (react-markdown + remark-gfm)
- Stop button (aborts the stream; a partial answer is kept on screen, not saved), Copy reply, typing indicator
- "Add suggestion to brief" menu → Scope of work (appended text) or Pages & features / Acceptance criteria / Assumptions / Open questions (bullet lines become items)
- Missing-requirement alerts computed from the selected project's saved fields; clicking one asks the AI about it
- Suggestion chips differ for the general studio vs a project
- Clear conversation (with confirmation) = `DELETE /api/ai/history?project_id=` → soft clear: sets `cleared_at`, messages hidden, never deleted. History/context queries filter `cleared_at: null`. General-studio history is `project_id: null` only.
