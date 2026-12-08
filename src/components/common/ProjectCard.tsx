import { ArrowUpRight, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import type { Project } from "@/lib/types";

const statusStyles = { draft: "border-white/10 bg-white/5 text-[#B3B3B3]", review: "border-amber-400/20 bg-amber-400/10 text-amber-300", approved: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300" };

export default function ProjectCard({ project, compact = false }: { project: Project; compact?: boolean }) {
  return <Link to={`/projects/${project.id}`} className={`group block min-w-[280px] ${compact ? "max-w-[320px]" : "max-w-[370px]"} flex-1 rounded-xl border border-white/10 bg-[#1C1C1C] p-5 transition-all duration-300 hover:-translate-y-1.5 hover:border-red-600/50 hover:shadow-[0_16px_40px_rgba(229,9,20,.16)]`} data-testid={`project-card-${project.id}`}>
    <div className="mb-7 flex items-start justify-between"><span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B3B3B3]" data-testid={`project-card-category-${project.id}`}>{project.category}</span><span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold capitalize ${statusStyles[project.status]}`} data-testid={`project-card-status-${project.id}`}>{project.status}</span></div>
    <h3 className="line-clamp-2 text-lg font-semibold tracking-tight text-white" data-testid={`project-card-title-${project.id}`}>{project.title}</h3><p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#8E8E93]" data-testid={`project-card-description-${project.id}`}>{project.description}</p>
    <div className="mt-7"><div className="mb-2 flex items-center justify-between text-xs text-[#757575]"><span>Brief progress</span><span className="font-mono text-white">{project.progress}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#E50914] to-[#8B5CF6]" style={{ width: `${project.progress}%` }} /></div></div>
    <div className="mt-5 flex items-center justify-between border-t border-white/8 pt-4 text-xs text-[#757575]"><span className="flex items-center gap-1.5"><Clock3 size={13} /> Updated {new Date(project.updated_at).toLocaleDateString()}</span><span className="grid h-7 w-7 place-items-center rounded-full bg-white/5 text-white transition-colors group-hover:bg-[#E50914]"><ArrowUpRight size={14} /></span></div>
  </Link>;
}
