import { useState, type ReactNode } from "react";
import Navbar from "@/components/layout/Navbar";
import Sidebar from "@/components/layout/Sidebar";

export default function AppShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("light", next === "light");
  };
  return <div className="min-h-svh bg-[#080808] text-white" data-testid="app-shell"><Navbar appMode onMenu={() => setSidebarOpen(true)} theme={theme} onTheme={toggleTheme} /><div className="mx-auto flex max-w-[1440px]"><Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} /><main className="min-w-0 flex-1">{children}</main></div></div>;
}
