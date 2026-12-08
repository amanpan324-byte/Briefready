import io
import secrets
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

from clerk_auth import require_user
from lib.db import db
from models.project import ActivityItem, Project, ProjectCreate, ProjectListResponse, ProjectUpdate, ShareResponse

router = APIRouter(prefix="/projects", tags=["projects"])


def _scope(user: dict) -> dict:
    return {"user_id": user["user_id"]}


def _brief_from_input(input: ProjectCreate):
    from models.project import BriefContent, Milestone
    return BriefContent(
        overview=input.description,
        objectives=[input.objective] if input.objective else [],
        scope_of_work=f"Define and deliver the {input.title} experience for {input.target_audience or 'the target audience'}.",
        deliverables=["Approved project brief", "Production-ready experience"],
        pages_and_features=input.required_pages + input.important_features,
        content_responsibilities=input.content_responsibilities,
        timeline_and_milestones=[Milestone(name="Discovery & alignment", date=input.deadline or "TBD")],
        acceptance_criteria=["All agreed requirements are represented", "Stakeholders approve the final brief"],
        assumptions=["Project stakeholders are available for review"],
        open_questions=["What is the final launch date?"] if not input.deadline else [],
    )


async def _get_project(project_id: str, user: dict) -> Project:
    doc = await db.projects.find_one({"id": project_id, **_scope(user)}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    return Project(**doc)


@router.get("", response_model=ProjectListResponse)
async def list_projects(user: dict = Depends(require_user), search: str = Query(default=""), status: str = Query(default="")):
    query = _scope(user)
    if search:
        query["$or"] = [{"title": {"$regex": search, "$options": "i"}}, {"category": {"$regex": search, "$options": "i"}}]
    if status:
        query["status"] = status
    docs = await db.projects.find(query, {"_id": 0}).sort("updated_at", -1).to_list(1000)
    return ProjectListResponse(items=[Project(**doc) for doc in docs], total=len(docs))


@router.post("", response_model=Project)
async def create_project(input: ProjectCreate, user: dict = Depends(require_user)):
    project = Project(**input.model_dump(), brief=_brief_from_input(input))
    doc = project.model_dump()
    doc["user_id"] = user["user_id"]
    await db.projects.insert_one(doc)
    await db.activity.insert_one({"id": str(uuid.uuid4()), "project_id": project.id, "user_id": user["user_id"],
                                  "label": "Brief created", "detail": "New project brief started", "timestamp": project.created_at,
                                  "kind": "created"})
    return project


@router.get("/{project_id}", response_model=Project)
async def get_project(project_id: str, user: dict = Depends(require_user)):
    return await _get_project(project_id, user)


@router.patch("/{project_id}", response_model=Project)
async def update_project(project_id: str, input: ProjectUpdate, user: dict = Depends(require_user)):
    await _get_project(project_id, user)
    changes = input.model_dump(exclude_unset=True)
    changes["updated_at"] = datetime.now(timezone.utc)
    await db.projects.update_one({"id": project_id, **_scope(user)}, {"$set": changes})
    await db.activity.insert_one({"id": str(uuid.uuid4()), "project_id": project_id, "user_id": user["user_id"],
                                  "label": "Brief updated", "detail": "Project details saved", "timestamp": changes["updated_at"],
                                  "kind": "updated"})
    return await _get_project(project_id, user)


@router.post("/{project_id}/approve", response_model=Project)
async def approve_project(project_id: str, user: dict = Depends(require_user)):
    await _get_project(project_id, user)
    now = datetime.now(timezone.utc)
    await db.projects.update_one({"id": project_id, **_scope(user)}, {"$set": {"status": "approved", "progress": 100, "updated_at": now}})
    await db.activity.insert_one({"id": str(uuid.uuid4()), "project_id": project_id, "user_id": user["user_id"],
                                  "label": "Brief approved", "detail": "Ready to share with the team", "timestamp": now, "kind": "approved"})
    return await _get_project(project_id, user)


@router.get("/{project_id}/activity", response_model=list[ActivityItem])
async def project_activity(project_id: str, user: dict = Depends(require_user)):
    await _get_project(project_id, user)
    docs = await db.activity.find({"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0}).sort("timestamp", -1).to_list(100)
    return [ActivityItem(**doc) for doc in docs]


@router.post("/{project_id}/share", response_model=ShareResponse)
async def share_project(project_id: str, user: dict = Depends(require_user)):
    project = await _get_project(project_id, user)
    token = project.share_token or secrets.token_urlsafe(18)
    now = datetime.now(timezone.utc)
    await db.projects.update_one({"id": project_id, **_scope(user)}, {"$set": {"share_token": token, "updated_at": now}})
    await db.activity.insert_one({"id": str(uuid.uuid4()), "project_id": project_id, "user_id": user["user_id"],
                                  "label": "Brief shared", "detail": "A secure read-only link was created", "timestamp": now, "kind": "shared"})
    return ShareResponse(token=token, url_path=f"/share/{token}")


@router.get("/shared/{token}", response_model=Project)
async def get_shared_project(token: str):
    doc = await db.projects.find_one({"share_token": token}, {"_id": 0, "user_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Shared brief not found")
    return Project(**doc)


@router.get("/{project_id}/export")
async def export_project(project_id: str, user: dict = Depends(require_user)):
    project = await _get_project(project_id, user)
    stream = io.BytesIO()
    pdf = canvas.Canvas(stream, pagesize=letter)
    width, height = letter
    y = height - 48
    pdf.setTitle(project.title)
    pdf.setFont("Helvetica-Bold", 20)
    pdf.drawString(48, y, project.title)
    y -= 28
    pdf.setFont("Helvetica", 10)
    pdf.setFillColorRGB(0.4, 0.4, 0.4)
    pdf.drawString(48, y, f"{project.category}  ·  {project.status.title()}  ·  BriefReady")
    y -= 28
    pdf.setFillColorRGB(0.1, 0.1, 0.1)
    for heading, body in [("Project Overview", project.brief.overview), ("Objectives", "\n".join(f"• {x}" for x in project.brief.objectives)),
                          ("Scope of Work", project.brief.scope_of_work), ("Deliverables", "\n".join(f"• {x}" for x in project.brief.deliverables)),
                          ("Acceptance Criteria", "\n".join(f"• {x}" for x in project.brief.acceptance_criteria))]:
        if y < 90:
            pdf.showPage(); y = height - 48
        pdf.setFont("Helvetica-Bold", 12); pdf.drawString(48, y, heading); y -= 17
        pdf.setFont("Helvetica", 10)
        for line in (body or "Not specified").splitlines() or ["Not specified"]:
            pdf.drawString(56, y, line[:105]); y -= 14
        y -= 12
    pdf.save()
    return Response(content=stream.getvalue(), media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{project.id}-brief.pdf"'})
