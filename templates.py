from fastapi import APIRouter
from models.project import Template

router = APIRouter(prefix="/templates", tags=["templates"])

TEMPLATES = [
    Template(id="saas-launch", name="SaaS Launch", category="Product", description="Turn a product concept into a sharp launch-ready brief.", color="#E50914", usage_count=248, sections=["Overview", "Audience", "Scope", "Milestones"]),
    Template(id="marketing-site", name="Marketing Site", category="Marketing", description="Align brand, content, pages, and conversion goals in one place.", color="#8B5CF6", usage_count=182, sections=["Positioning", "Pages", "Content", "Acceptance"]),
    Template(id="internal-tool", name="Internal Tool", category="Operations", description="Give internal teams a clear path from process pain to shipped workflow.", color="#0EA5E9", usage_count=96, sections=["Users", "Workflow", "Permissions", "Rollout"]),
    Template(id="mobile-app", name="Mobile App", category="Experience", description="Map a mobile experience with confidence before the first sprint.", color="#F59E0B", usage_count=134, sections=["Core loop", "Screens", "Features", "Release"]),
]


@router.get("", response_model=list[Template])
async def list_templates():
    return TEMPLATES
