import { SignInButton, UserButton, useAuth, useUser } from "@clerk/react";
import { Bell, Menu, Moon, Search, Sun, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface NavbarProps {
  onMenu: () => void;
  theme: "dark" | "light";
  onTheme: () => void;
  appMode?: boolean;
}

export default function Navbar({ onMenu, theme, onTheme, appMode = false }: NavbarProps) {
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#080808]/85 backdrop-blur-xl" data-testid="main-navbar">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-8">
        {appMode && <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 lg:hidden" onClick={onMenu} data-testid="mobile-menu-button"><Menu size={20} /></Button>}
        <Link to={appMode ? "/app" : "/"} className="flex items-center gap-2" data-testid="brand-logo-link">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#E50914] text-sm font-black text-white shadow-[0_0_24px_rgba(229,9,20,.32)]">B</span>
          <span className="hidden text-sm font-bold tracking-[0.2em] text-white sm:block">BRIEFREADY</span>
        </Link>
        {!appMode && <nav className="ml-8 hidden items-center gap-7 text-sm text-[#B3B3B3] md:flex" data-testid="landing-nav"><a href="#tools" data-testid="landing-tools-link">Tools</a><a href="#workflow" data-testid="landing-workflow-link">How it works</a><Link to="/templates" data-testid="landing-templates-link">Templates</Link></nav>}
        {appMode && <div className="relative ml-3 hidden max-w-[280px] flex-1 md:block"><Search className="absolute left-3 top-2.5 text-[#757575]" size={16} /><input placeholder="Search projects" onKeyDown={(e) => { if (e.key === "Enter") { const q = e.currentTarget.value.trim(); navigate(q ? `/projects?search=${encodeURIComponent(q)}` : "/projects"); } }} className="h-9 w-full rounded-md border border-white/10 bg-white/5 pl-9 pr-3 text-sm text-white outline-none placeholder:text-[#757575] focus:border-red-500/70" data-testid="project-search-input" /></div>}
        <div className="ml-auto flex items-center gap-2">
          {appMode && <Link to="/notifications" className="relative grid h-9 w-9 place-items-center rounded-md text-[#B3B3B3] hover:bg-white/10 hover:text-white" data-testid="notifications-nav-link"><Bell size={18} /><span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#E50914]" /></Link>}
          <Button variant="ghost" size="icon" onClick={onTheme} className="text-[#B3B3B3] hover:bg-white/10 hover:text-white" data-testid="theme-toggle-button">{theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}</Button>
          {isSignedIn ? <div className="ml-1" data-testid="user-profile-menu"><UserButton /></div> : <SignInButton mode="redirect"><Button variant="outline" size="sm" className="border-white/15 bg-white/5 text-white hover:bg-white/10" data-testid="navbar-sign-in-button">Sign in</Button></SignInButton>}
        </div>
      </div>
      {appMode && location.pathname !== "/app" && <div className="hidden" data-testid="current-route-marker">{location.pathname}</div>}
    </header>
  );
}
