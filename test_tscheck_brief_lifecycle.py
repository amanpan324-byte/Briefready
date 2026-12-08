"""Covers: multi-step brief creation persists, brief editor save + approve,
share + PDF export (acceptance_matrix criteria 2-4). Hits the live FastAPI
server over HTTP with a real Clerk-signed session for the shared dev test user.
"""

import httpx
import pytest

from .conftest import api_url


def _create_project(client: httpx.Client, headers: dict, suffix: str) -> dict:
    payload = {
        "title": f"tscheck-lifecycle-{suffix}",
        "description": "A tscheck automated backend test project for the brief lifecycle.",
        "category": "Product",
        "objective": "Validate backend persistence of the brief lifecycle.",
        "target_audience": "QA engineers",
        "required_pages": ["Dashboard"],
        "important_features": ["Team comments"],
        "deadline": None,
        "budget": None,
        "content_responsibilities": "",
    }
    resp = client.post("/projects", json=payload, headers=headers)
    assert resp.status_code == 200, f"create failed: {resp.status_code} {resp.text[:300]}"
    return resp.json()


def test_create_project_requires_auth(client: httpx.Client):
    """Unauthenticated create is rejected (401/403), not silently accepted."""
    resp = client.post(
        "/projects",
        json={"title": "tscheck-noauth", "description": "Should be rejected without auth."},
    )
    assert resp.status_code in (401, 403), (
        f"expected auth rejection, got {resp.status_code}: {resp.text[:300]}"
    )


def test_brief_lifecycle_create_save_approve_share_export(client: httpx.Client, auth_headers: dict):
    import time

    suffix = str(int(time.time() * 1000))

    # 1. Multi-step brief creation persists (POST /api/projects)
    project = _create_project(client, auth_headers, suffix)
    project_id = project["id"]
    assert project["title"] == f"tscheck-lifecycle-{suffix}"
    assert project["status"] == "draft"
    assert "Dashboard" in project["required_pages"]

    get_resp = client.get(f"/projects/{project_id}", headers=auth_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["title"] == project["title"]

    # 2. Brief editor save persists across reload (PATCH /api/projects/:id)
    edited_overview = f"Edited overview {suffix}"
    brief = dict(project["brief"])
    brief["overview"] = edited_overview
    patch_resp = client.patch(f"/projects/{project_id}", json={"brief": brief}, headers=auth_headers)
    assert patch_resp.status_code == 200, patch_resp.text[:300]
    assert patch_resp.json()["brief"]["overview"] == edited_overview

    reread = client.get(f"/projects/{project_id}", headers=auth_headers)
    assert reread.json()["brief"]["overview"] == edited_overview, "edit did not persist on reload"

    # 3. Approve brief -> status approved, progress 100%
    approve_resp = client.post(f"/projects/{project_id}/approve", headers=auth_headers)
    assert approve_resp.status_code == 200, approve_resp.text[:300]
    approved = approve_resp.json()
    assert approved["status"] == "approved"
    assert approved["progress"] == 100

    # 4. Share produces a token; shared read-only endpoint needs no auth
    share_resp = client.post(f"/projects/{project_id}/share", headers=auth_headers)
    assert share_resp.status_code == 200, share_resp.text[:300]
    share_token = share_resp.json()["url_path"].rsplit("/", 1)[-1]
    assert share_token

    shared_resp = client.get(f"/projects/shared/{share_token}")
    assert shared_resp.status_code == 200
    assert shared_resp.json()["title"] == project["title"]

    # 5. PDF export returns a real PDF
    export_resp = client.get(f"/projects/{project_id}/export", headers=auth_headers)
    assert export_resp.status_code == 200
    assert "application/pdf" in export_resp.headers.get("content-type", "")
    assert export_resp.content[:4] == b"%PDF"
