from datetime import datetime, timezone
from typing import Literal
import uuid

from pydantic import BaseModel, Field


ProjectStatus = Literal["draft", "review", "approved"]


class Milestone(BaseModel):
    name: str
    date: str
    status: Literal["upcoming", "in_progress", "complete"] = "upcoming"


class BriefContent(BaseModel):
    overview: str = ""
    objectives: list[str] = Field(default_factory=list)
    scope_of_work: str = ""
    deliverables: list[str] = Field(default_factory=list)
    pages_and_features: list[str] = Field(default_factory=list)
    content_responsibilities: str = ""
    timeline_and_milestones: list[Milestone] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)
    assumptions: list[str] = Field(default_factory=list)
    open_questions: list[str] = Field(default_factory=list)


class ProjectCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    description: str = Field(min_length=10, max_length=5000)
    category: str = "Product"
    objective: str = ""
    target_audience: str = ""
    required_pages: list[str] = Field(default_factory=list)
    important_features: list[str] = Field(default_factory=list)
    deadline: str | None = None
    budget: str | None = None
    content_responsibilities: str = ""


class ProjectUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=5000)
    category: str | None = None
    objective: str | None = None
    target_audience: str | None = None
    required_pages: list[str] | None = None
    important_features: list[str] | None = None
    deadline: str | None = None
    budget: str | None = None
    content_responsibilities: str | None = None
    brief: BriefContent | None = None


class Project(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    category: str
    objective: str = ""
    target_audience: str = ""
    required_pages: list[str] = Field(default_factory=list)
    important_features: list[str] = Field(default_factory=list)
    deadline: str | None = None
    budget: str | None = None
    content_responsibilities: str = ""
    status: ProjectStatus = "draft"
    progress: int = 18
    brief: BriefContent = Field(default_factory=BriefContent)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    share_token: str | None = None


class ProjectListResponse(BaseModel):
    items: list[Project]
    total: int


class ShareResponse(BaseModel):
    token: str
    url_path: str


class ActivityItem(BaseModel):
    id: str
    label: str
    detail: str
    timestamp: datetime
    kind: Literal["created", "updated", "review", "approved", "shared"]


class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    project_id: str | None = None
    role: Literal["user", "assistant"]
    content: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    project_id: str | None = None


class ClearHistoryResponse(BaseModel):
    cleared: int


class Template(BaseModel):
    id: str
    name: str
    category: str
    description: str
    color: str
    usage_count: int
    sections: list[str]
