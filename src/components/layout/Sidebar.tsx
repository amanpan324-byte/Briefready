import { LayoutDashboard, Library, MessageSquareText, Plus, Settings, UserRound, X, FolderKanban } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

const links = [
  { label: "Home", path: "/app", icon: LayoutDashboard },
  { label: "My projects", path: "/projects", icon: FolderKanban },
  { label: "AI Studio", path: "/ai-studio", icon: MessageSquareText },
  { label: "Templates", path: "/templates", icon: Library },
];

export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const location = useLocation();
  return <>
    {open && <button className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={onClose} aria-label="Close sidebar" data-testid="sidebar-overlay" />}
    <aside className={`fixed bottom-0 left-0 top-[72px] z-40 w-[250px] border-r border-white/10 bg-[#0D0D0E] p-4 transition-transform duration-300 lg:sticky lg:top-[72px] lg:block lg:h-[calc(100svh-72px)] ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`} data-testid="app-sidebar">
      <div className="mb-5 flex items-center justify-between lg:hidden"><span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#757575]">Workspace</span><button onClick={onClose} data-testid="sidebar-close-button"><X size={18} /></button></div>
      <Link to="/projects/new" onClick={onClose} className="mb-7 flex items-center gap-2 rounded-lg bg-[#E50914] px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(229,9,20,.2)] transition-transform hover:scale-[1.02]" data-testid="sidebar-create-brief-button"><Plus size={17} /> Create new brief</Link>
      <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#757575]" data-testid="sidebar-primary-label">Workspace</p>
      <nav className="space-y-1" data-testid="sidebar-primary-nav">{links.map(({ label, path, icon: Icon }) => { const active = location.pathname === path || (path !== "/app" && location.pathname.startsWith(path)); return <Link key={path} to={path} onClick={onClose} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${active ? "bg-white/10 text-white" : "text-[#8E8E93] hover:bg-white/5 hover:text-white"}`} data-testid={`sidebar-${label.toLowerCase().replaceAll(" ", "-")}-link`}><Icon size={17} className={active ? "text-[#E50914]" : ""} />{label}</Link>; })}</nav>
      <p className="mb-3 mt-9 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-[#757575]" data-testid="sidebar-account-label">Account</p>
      <nav className="space-y-1"><Link to="/profile" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#8E8E93] hover:bg-white/5 hover:text-white" data-testid="sidebar-profile-link"><UserRound size={17} /> Profile</Link><Link to="/settings" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#8E8E93] hover:bg-white/5 hover:text-white" data-testid="sidebar-settings-link"><Settings size={17} /> Settings</Link></nav>
      <div className="absolute bottom-6 left-4 right-4 rounded-xl border border-violet-400/20 bg-gradient-to-br from-violet-500/15 to-transparent p-4" data-testid="sidebar-ai-card"><p className="text-xs font-semibold text-white" data-testid="sidebar-ai-card-title">BriefReady AI</p><p className="mt-1 text-xs leading-relaxed text-[#8E8E93]" data-testid="sidebar-ai-card-copy">Turn the rough idea in your head into the brief your team can ship.</p><Link to="/ai-studio" className="mt-3 inline-block text-xs font-semibold text-violet-300 hover:text-white" data-testid="sidebar-ai-card-link">Open studio →</Link></div>
    </aside>
  </>;
}
