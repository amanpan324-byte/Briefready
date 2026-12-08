"""Pre-scaffolded pytest fixtures for the FastAPI backend.

Tests hit the live uvicorn process managed by supervisor (not an in-process ASGI app), so
the app under test is the same one the frontend and Playwright see. Do NOT re-create this
file — add app-specific fixtures below the marker at the bottom.
"""

import os

import httpx
import pytest
import pytest_asyncio

BACKEND_URL = os.environ.get("BACKEND_URL", "http://localhost:8001")
API_URL = f"{BACKEND_URL}/api"


def api_url(path: str = "") -> str:
    """Absolute URL for an /api route: api_url("/status") -> http://localhost:8001/api/status."""
    return f"{API_URL}{path}"


@pytest.fixture(scope="session")
def backend_url() -> str:
    return BACKEND_URL


@pytest.fixture
def client():
    """Sync httpx client rooted at /api — the default for endpoint tests.

    Example:
        def test_status(client):
            assert client.get("/status").status_code == 200
    """
    with httpx.Client(base_url=API_URL, timeout=30.0) as c:
        yield c


@pytest_asyncio.fixture
async def aclient():
    """Async variant, for tests that also await motor/backend helpers directly."""
    async with httpx.AsyncClient(base_url=API_URL, timeout=30.0) as c:
        yield c


# --- app-specific fixtures below this line ---

import time

CLERK_TEST_USER_ID = "user_3N9UlMuQTriuCYFhSmLtvRhvKy7"


def _clerk_secret_key() -> str:
    # Read directly from backend/.env so tests never need the value hardcoded or exported.
    env_path = os.path.join(os.path.dirname(__file__), "..", ".env")
    with open(env_path) as fh:
        for line in fh:
            if line.startswith("CLERK_SECRET_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


@pytest.fixture
def auth_headers():
    """Bearer header for the shared Clerk dev test user (see /app/memory/test_credentials.md).

    Mints a fresh short-lived session JWT via the Clerk Backend API for every test that
    needs it -- these tokens expire in ~60s so they are not cached across tests.
    """
    secret = _clerk_secret_key()
    if not secret:
        pytest.skip("CLERK_SECRET_KEY not configured")
    auth = {"Authorization": f"Bearer {secret}", "Content-Type": "application/json",
            "User-Agent": "tscheck-backend-tests"}
    with httpx.Client(base_url="https://api.clerk.com/v1", timeout=15.0) as clerk:
        session = clerk.post("/sessions", json={"user_id": CLERK_TEST_USER_ID}, headers=auth)
        session.raise_for_status()
        session_id = session.json()["id"]
        token_resp = clerk.post(f"/sessions/{session_id}/tokens", json={}, headers=auth)
        token_resp.raise_for_status()
        jwt = token_resp.json()["jwt"]
    return {"Authorization": f"Bearer {jwt}"}
