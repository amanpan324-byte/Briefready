import asyncio
import json
import logging
import os
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from clerk_auth import require_user
from lib.db import db
from models.project import ChatMessage, ChatRequest, ClearHistoryResponse

router = APIRouter(prefix="/ai", tags=["ai"])
logger = logging.getLogger(__name__)

AI_MODEL = ("openai", "gpt-5.6-terra")
AI_TIMEOUT_SECONDS = 120
HISTORY_TURNS = 12

SYSTEM_PROMPT = """You are BriefReady AI, an expert product strategist who helps people turn ideas into clear, buildable project briefs.

How to answer:
- Always give a useful, concrete answer. Never reply with only questions.
- When the user asks you to "create", "design" or "build" something (a login page, dashboard, checkout, feature, app),
  write a ready-to-use brief for it: Goal, Users, Key elements or fields, States and edge cases (loading, errors, empty),
  Acceptance criteria, and at most 3 open questions. Include concrete details (field names, button labels, validation rules).
- When a project is attached, tailor everything to that project's context.
- Use Markdown: short headings (###), bullet lists, **bold** for key terms. Keep it under about 350 words unless asked for more.
- You write briefs and specifications, not production code. If asked for code, give a short spec and offer the key structure in plain language.
- Never claim to have taken actions you did not take."""


async def _owns_project(project_id: str, user: dict):
    project = await db.projects.find_one({"id": project_id, "user_id": user["user_id"]}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


def _scope(user: dict, project_id: str | None) -> dict:
    # General studio conversations are stored with project_id = None.
    # Cleared conversations are soft-deleted (cleared_at set) and hidden, never removed.
    return {"user_id": user["user_id"], "project_id": project_id or None, "cleared_at": None}


def _sse(payload: dict) -> str:
    return f"data: {json.dumps(payload)}\n\n"


@router.get("/history", response_model=list[ChatMessage])
async def chat_history(project_id: str | None = None, user: dict = Depends(require_user)):
    if project_id:
        await _owns_project(project_id, user)
    docs = await db.chat_messages.find(_scope(user, project_id), {"_id": 0}).sort("created_at", 1).to_list(200)
    return [ChatMessage(**doc) for doc in docs]


@router.delete("/history", response_model=ClearHistoryResponse)
async def clear_history(project_id: str | None = None, user: dict = Depends(require_user)):
    if project_id:
        await _owns_project(project_id, user)
    result = await db.chat_messages.update_many(_scope(user, project_id),
                                                {"$set": {"cleared_at": datetime.now(timezone.utc)}})
    return ClearHistoryResponse(cleared=result.modified_count)


def _build_prompt(project: dict | None, prior: list[dict], message: str) -> str:
    if project:
        context = json.dumps({k: project.get(k) for k in (
            "title", "description", "category", "objective", "target_audience", "required_pages",
            "important_features", "deadline", "budget", "content_responsibilities", "status", "brief")}, default=str)
    else:
        context = "No project attached (general studio)."
    transcript = "\n".join(f"{m['role'].upper()}: {m['content'][:1500]}" for m in prior) or "(no earlier messages)"
    return f"PROJECT CONTEXT:\n{context}\n\nEARLIER CONVERSATION:\n{transcript}\n\nUSER REQUEST:\n{message}"


@router.post("/chat")
async def chat(input: ChatRequest, user: dict = Depends(require_user)):
    project = await _owns_project(input.project_id, user) if input.project_id else None
    prior = await db.chat_messages.find(_scope(user, input.project_id), {"_id": 0}).sort("created_at", -1).to_list(HISTORY_TURNS)
    prior.reverse()
    user_message = ChatMessage(project_id=input.project_id, role="user", content=input.message,
                               created_at=datetime.now(timezone.utc))

    async def event_stream():
        key = os.environ.get("EMERGENT_LLM_KEY", "")
        if not key:
            yield _sse({"type": "error", "message": "AI Studio isn't configured on this server (missing AI key)."})
            return
        full = ""
        try:
            from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage
            client = LlmChat(api_key=key, session_id=f"briefready-{user_message.id}", system_message=SYSTEM_PROMPT)
            client.with_model(*AI_MODEL)
            async with asyncio.timeout(AI_TIMEOUT_SECONDS):
                async for event in client.stream_message(UserMessage(text=_build_prompt(project, prior, input.message))):
                    if isinstance(event, TextDelta) and event.content:
                        full += event.content
                        yield _sse({"type": "delta", "content": event.content})
                    elif isinstance(event, StreamDone):
                        break
        except TimeoutError:
            logger.warning("AI chat timed out after %ss", AI_TIMEOUT_SECONDS)
            yield _sse({"type": "error", "message": "The AI took too long to answer. Please try again."})
            return
        except Exception:
            logger.exception("AI chat failed")
            yield _sse({"type": "error", "message": "The AI service failed to answer. Please try again in a moment."})
            return
        if not full.strip():
            yield _sse({"type": "error", "message": "The AI returned an empty answer. Please try rephrasing or try again."})
            return
        # Persist the exchange only once a real answer exists, so history never holds unanswered prompts.
        assistant = ChatMessage(project_id=input.project_id, role="assistant", content=full)
        await db.chat_messages.insert_many([
            {**user_message.model_dump(), "user_id": user["user_id"]},
            {**assistant.model_dump(), "user_id": user["user_id"]},
        ])
        yield _sse({"type": "done", "message": assistant.model_dump(mode="json")})

    return StreamingResponse(event_stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})
