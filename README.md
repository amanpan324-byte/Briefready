# AI Integration

This folder contains AI-specific setup and documentation, separated from the frontend,
backend business routes, and database.

## Where the working AI code lives

The active AI Studio API router remains at:

`backend/routers/ai.py`

It is mounted by `backend/server.py` at `/api/ai`. The router streams responses,
loads chat history, and saves successful conversations to MongoDB. Its current
provider integration uses the `emergentintegrations` Python package.

## Configure AI locally

1. Open `backend/.env` (create it by copying `backend/.env.example`).
2. Set `EMERGENT_LLM_KEY` to your own valid key.
3. Install backend packages using `backend/requirements-local.txt`.
4. Restart the backend.

Do not put API keys in frontend files or commit `.env` files.

## Important

AI is not a separate server in this export. It is a logically separate feature
module exposed through the FastAPI backend. Keeping the router at its current
path avoids breaking existing imports and API routes.
