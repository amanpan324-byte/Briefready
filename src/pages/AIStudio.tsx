import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Bot, CheckCircle2, Eraser, Lightbulb, Send, Sparkles, Square } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ChatBubble from "@/components/ai/ChatBubble";
import { BRIEF_SECTIONS, type BriefSection, type UiMessage } from "@/lib/briefSections";
import { ApiError, apiDelete, apiGet, apiPatch, apiPostStream } from "@/lib/api";
import type { ChatMessage, ClearHistoryResponse, Project, ProjectListResponse } from "@/lib/types";

const CLIENT_TIMEOUT_MS = 130_000;

const GENERAL_SUGGESTIONS = [
  "Create a login page",
  "Plan an MVP for a booking app",
  "What makes a great project brief?",
  "Suggest features for a client portal",
];
const PROJECT_SUGGESTIONS = [
  "What is missing from this brief?",
  "Recommend features for this project",
  "Suggest acceptance criteria",
  "Turn this into milestones",
];

interface Gap { key: string; label: string; prompt: string }

/** Real gaps in the selected project's brief, derived from its saved fields. */
function findGaps(project: Project | undefined): Gap[] {
  if (!project) return [];
  const gaps: Gap[] = [];
  const add = (missing: boolean, key: string, label: string, prompt: string) => { if (missing) gaps.push({ key, label, prompt }); };
  const b = project.brief;
  add(!project.objective.trim() && !b.objectives.some((o) => o.trim()), "objective", "Project objective", "Help me define a clear, measurable objective for this project.");
  add(!project.target_audience.trim(), "audience", "Target audience", "Who should the target audience be for this project? Suggest 2-3 specific user groups.");
  add(!project.required_pages.length && !b.pages_and_features.some((p) => p.trim()), "pages", "Pages & features", "Recommend the pages and key features this project needs.");
  add(!b.acceptance_criteria.filter((c) => c.trim()).length || b.acceptance_criteria.length <= 2, "criteria", "Acceptance criteria", "Suggest specific acceptance criteria for this project.");
  add(!project.deadline, "deadline", "Deadline & milestones", "Propose a realistic timeline with milestones for this project.");
  add(!project.budget, "budget", "Budget range", "What budget range should I plan for this project, and what drives the cost?");
  add(!project.content_responsibilities.trim() && !b.content_responsibilities.trim(), "content", "Content owner", "Who should own copy, assets and approvals for this project?");
  const open = b.open_questions.filter((q) => q.trim()).length;
  add(open > 0, "questions", `${open} open question${open === 1 ? "" : "s"}`, "Help me answer the open questions in this brief.");
  return gaps;
}

function toItems(content: string): string[] {
  const bullets = content.split("\n").map((l) => l.trim()).filter((l) => /^([-*•]|\d+\.)\s+/.test(l))
    .map((l) => l.replace(/^([-*•]|\d+\.)\s+/, "").replace(/\*\*/g, "").trim()).filter(Boolean);
  return bullets.length ? bullets.slice(0, 15) : [content.replace(/[#*]/g, "").trim()];
}

function errorText(err: unknown): string {
  if (err instanceof DOMException && err.name === "TimeoutError") return "The AI took too long to answer. Please try again.";
  if (err instanceof ApiError && err.status === 401) return "Your session expired. Please sign in again.";
  if (err instanceof ApiError && err.status === 404) return "That project no longer exists. Pick another one.";
  return "Couldn't reach the AI service. Check your connection and try again.";
}

export default function AIStudio() {
  const location = useLocation();
  const initialProject = (location.state as { projectId?: string } | null)?.projectId ?? "";
  const [selectedProject, setSelectedProject] = useState(initialProject);
  const [input, setInput] = useState("");
  const [local, setLocal] = useState<UiMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const projects = useQuery({ queryKey: ["projects"], queryFn: () => apiGet<ProjectListResponse>("/projects"), retry: false });
  const historyKey = ["chat-history", selectedProject];
  const history = useQuery({
    queryKey: historyKey,
    queryFn: () => apiGet<ChatMessage[]>(`/ai/history${selectedProject ? `?project_id=${selectedProject}` : ""}`),
    retry: false,
  });
  const project = useQuery({
    queryKey: ["project", selectedProject],
    queryFn: () => apiGet<Project>(`/projects/${selectedProject}`),
    enabled: Boolean(selectedProject),
    retry: false,
  });

  const messages: UiMessage[] = useMemo(() => [...(history.data ?? []), ...local], [history.data, local]);
  const gaps = useMemo(() => findGaps(project.data), [project.data]);
  const suggestions = selectedProject ? PROJECT_SUGGESTIONS : GENERAL_SUGGESTIONS;

  // Keep the newest message in view while the answer streams in.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: streaming ? "auto" : "smooth" });
  }, [messages, streaming]);

  // Stop any in-flight answer when leaving the page or switching project.
  useEffect(() => () => abortRef.current?.abort(), []);

  const patchLocal = (id: string, patch: (m: UiMessage) => Partial<UiMessage>) =>
    setLocal((cur) => cur.map((m) => (m.id === id ? { ...m, ...patch(m) } : m)));

  const send = async (raw = input) => {
    const text = raw.trim();
    if (!text || streaming) return;
    setInput("");
    const stamp = Date.now();
    const assistantId = `local-assistant-${stamp}`;
    const now = new Date().toISOString();
    setLocal((cur) => [
      ...cur.filter((m) => m.status !== "error"),
      { id: `local-user-${stamp}`, project_id: selectedProject || null, role: "user", content: text, created_at: now },
      { id: assistantId, project_id: selectedProject || null, role: "assistant", content: "", created_at: now, status: "streaming" },
    ]);
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(CLIENT_TIMEOUT_MS)]);
    const result: { outcome: "done" | "error" | "none"; failure: string } = { outcome: "none", failure: "" };
    try {
      await apiPostStream("/ai/chat", { message: text, project_id: selectedProject || null }, (event) => {
        if (event.type === "delta") patchLocal(assistantId, (m) => ({ content: m.content + event.content }));
        else if (event.type === "done") result.outcome = "done";
        else if (event.type === "error") { result.outcome = "error"; result.failure = event.message; }
      }, signal);
      if (result.outcome === "none") { result.outcome = "error"; result.failure = "The answer was cut off before it finished. Please try again."; }
    } catch (err) {
      if (controller.signal.aborted) {
        patchLocal(assistantId, (m) => (m.content ? { status: "stopped" } : { status: "error", content: "You stopped the answer.", retryText: text }));
        setStreaming(false);
        return;
      }
      result.outcome = "error";
      result.failure = errorText(err);
    }
    setStreaming(false);
    const failure = result.failure;
    if (result.outcome === "done") {
      await queryClient.invalidateQueries({ queryKey: historyKey });
      setLocal([]);
    } else {
      // Keep the question visible; replace the empty/partial answer with a clear error and a retry.
      setLocal((cur) => cur.flatMap((m) => {
        if (m.id === `local-user-${stamp}`) return [];
        if (m.id === assistantId) return [{ ...m, role: "assistant", status: "error", content: failure, retryText: text }];
        return [m];
      }));
    }
  };

  const stop = () => abortRef.current?.abort();

  const clear = useMutation({
    mutationFn: () => apiDelete<ClearHistoryResponse>(`/ai/history${selectedProject ? `?project_id=${selectedProject}` : ""}`),
    onSuccess: async () => {
      setLocal([]);
      setConfirmClear(false);
      await queryClient.invalidateQueries({ queryKey: historyKey });
      toast.success("Conversation cleared");
    },
    onError: () => toast.error("Could not clear the conversation"),
  });

  const addToBrief = async (section: BriefSection, content: string) => {
    if (!selectedProject) { toast.error("Choose a project in “Working on” first"); return; }
    try {
      const current = await apiGet<Project>(`/projects/${selectedProject}`);
      const brief = { ...current.brief };
      if (section === "scope_of_work") {
        brief.scope_of_work = [brief.scope_of_work, content].filter((s) => s.trim()).join("\n\n");
      } else {
        brief[section] = [...brief[section].filter((s) => s.trim()), ...toItems(content)];
      }
      await apiPatch<Project>(`/projects/${selectedProject}`, { brief });
      await queryClient.invalidateQueries({ queryKey: ["project", selectedProject] });
      void queryClient.invalidateQueries({ queryKey: ["activity", selectedProject] });
      const label = BRIEF_SECTIONS.find((s) => s.key === section)?.label ?? "the brief";
      toast.success(`Added to ${label}`, {
        action: { label: "Open brief", onClick: () => window.location.assign(`/projects/${selectedProject}`) },
      });
    } catch {
      toast.error("Could not add suggestion to brief");
    }
  };

  const switchProject = (id: string) => {
    abortRef.current?.abort();
    setSelectedProject(id);
    setLocal([]);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-10" data-testid="ai-studio-page">
      <div className="mx-auto max-w-[1200px]">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.22em] text-violet-400">AI Studio</p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight" data-testid="ai-studio-heading">Think it through.</h1>
            <p className="mt-2 text-sm text-[#8E8E93]" data-testid="ai-studio-subtitle">A sharper second brain for every project decision.</p>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs text-[#757575]" htmlFor="studio-project">Working on</label>
            <select id="studio-project" value={selectedProject} onChange={(e) => switchProject(e.target.value)} className="h-9 max-w-[220px] rounded-md border border-white/10 bg-[#1C1C1C] px-3 text-xs text-white outline-none" data-testid="ai-studio-project-select">
              <option value="">General studio</option>
              {(projects.data?.items ?? []).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_280px]">
          <section className="flex h-[calc(100svh-270px)] min-h-[440px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141414]" data-testid="ai-chat-window">
            <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-400/15 text-violet-300"><Sparkles size={18} /></span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">BriefReady AI</p>
                <p className="truncate text-[11px] text-[#757575]" data-testid="ai-status-text">
                  {streaming ? "Writing an answer…" : project.data ? `Using “${project.data.title}” as context` : "General studio, no project attached"}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)} disabled={!messages.length || streaming} className="ml-auto gap-1.5 text-xs text-[#8E8E93] hover:bg-white/10 hover:text-white" data-testid="ai-clear-conversation-button">
                <Eraser size={15} /> Clear
              </Button>
            </div>

            <div ref={listRef} className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-5" data-testid="ai-message-list" aria-live="polite">
              {history.isLoading && <p className="text-sm text-[#757575]" data-testid="ai-history-loading">Loading conversation…</p>}
              {history.isError && <p className="flex items-center gap-2 text-sm text-red-300" data-testid="ai-history-error"><AlertCircle size={15} /> Couldn't load the conversation history.</p>}
              {!history.isLoading && !messages.length && (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl border border-violet-400/20 bg-violet-400/10 text-violet-300"><Bot size={25} /></span>
                  <h2 className="mt-5 text-lg font-semibold" data-testid="ai-empty-title">Where should we start?</h2>
                  <p className="mt-2 max-w-sm text-sm leading-6 text-[#8E8E93]">Ask for a page, a feature, a scope, risks, or anything that makes the brief easier to build. Try “Create a login page”.</p>
                </div>
              )}
              {messages.map((m) => (
                <ChatBubble key={m.id} message={m} canAddToBrief={Boolean(selectedProject)} onAddToBrief={(s, c) => void addToBrief(s, c)} onRetry={(t) => void send(t)} />
              ))}
            </div>

            <div className="border-t border-white/10 p-4">
              <div className="mb-3 flex gap-2 overflow-x-auto [scrollbar-width:none]">
                {suggestions.map((s) => (
                  <button key={s} onClick={() => void send(s)} disabled={streaming} className="flex-none rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-[#B3B3B3] hover:border-violet-400/40 hover:text-white disabled:opacity-40" data-testid={`ai-suggestion-${s.toLowerCase().replaceAll(" ", "-").replaceAll("?", "")}`}>{s}</button>
                ))}
              </div>
              <div className="flex items-end gap-2 rounded-xl border border-white/10 bg-[#1C1C1C] p-2 focus-within:border-violet-400/50">
                <textarea value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} rows={1} maxLength={4000} placeholder="Ask anything, e.g. “Create a login page”…" className="max-h-40 min-h-[42px] flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-6 text-white outline-none placeholder:text-[#757575]" data-testid="ai-studio-input" aria-label="Message BriefReady AI" />
                {streaming ? (
                  <Button onClick={stop} size="icon" variant="outline" className="border-white/15 bg-white/5 text-white hover:bg-white/10" data-testid="ai-stop-button" aria-label="Stop answer"><Square size={14} /></Button>
                ) : (
                  <Button onClick={() => void send()} disabled={!input.trim()} size="icon" className="bg-[#E50914] text-white hover:bg-[#F40612]" data-testid="ai-studio-send-button" aria-label="Send message"><Send size={16} /></Button>
                )}
              </div>
              <p className="mt-2 text-[11px] text-[#5f5f63]">Enter to send · Shift+Enter for a new line</p>
            </div>
          </section>

          <aside className="space-y-5">
            <div className="rounded-xl border border-white/10 bg-[#141414] p-5" data-testid="ai-missing-requirements-card">
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${selectedProject && !gaps.length ? "bg-emerald-400" : "bg-amber-400"}`} />
                <h3 className="text-sm font-semibold">Missing requirements</h3>
              </div>
              {!selectedProject ? (
                <p className="mt-4 text-sm leading-6 text-[#8E8E93]" data-testid="ai-missing-requirements-hint">Pick a project under “Working on” to see what its brief is still missing.</p>
              ) : project.isLoading ? (
                <p className="mt-4 text-sm text-[#757575]">Checking the brief…</p>
              ) : gaps.length ? (
                <>
                  <p className="mt-3 text-xs leading-5 text-[#8E8E93]">Click a gap to ask the AI about it.</p>
                  <div className="mt-4 space-y-2">
                    {gaps.map((g) => (
                      <button key={g.key} onClick={() => void send(g.prompt)} disabled={streaming} className="flex w-full items-center justify-between rounded-lg bg-white/5 px-3 py-2.5 text-left text-xs text-[#B3B3B3] hover:bg-white/10 hover:text-white disabled:opacity-50" data-testid={`missing-requirement-${g.key}`}>
                        <span>{g.label}</span><span className="text-amber-300">Ask AI →</span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="mt-4 flex items-center gap-2 text-sm text-emerald-300" data-testid="ai-missing-requirements-complete"><CheckCircle2 size={15} /> This brief covers the essentials.</p>
              )}
            </div>
            <div className="rounded-xl border border-white/10 bg-[#141414] p-5" data-testid="ai-tip-card">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[.18em] text-violet-300"><Lightbulb size={14} /> Studio tips</p>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-[#B3B3B3]">
                <li>Ask for something concrete: “Create a login page with Google sign-in”.</li>
                <li>Use <span className="text-white">Add suggestion to brief</span> to drop an answer into the section you choose.</li>
                <li>Tell the AI what can't change: deadline, budget, tech.</li>
              </ul>
              <Link to={selectedProject ? `/projects/${selectedProject}` : "/projects/new"} className="mt-4 inline-block text-xs font-semibold text-white hover:text-violet-300" data-testid="ai-new-brief-link">
                {selectedProject ? "Open this brief →" : "Start a new brief →"}
              </Link>
            </div>
          </aside>
        </div>
      </div>

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent className="border border-white/10 bg-[#141414] text-white" data-testid="ai-clear-dialog">
          <DialogHeader>
            <DialogTitle>Clear this conversation?</DialogTitle>
            <DialogDescription className="text-[#8E8E93]">
              The messages for {project.data ? `“${project.data.title}”` : "the general studio"} will be hidden from AI Studio. Your briefs are not affected.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="ghost" className="text-[#B3B3B3] hover:bg-white/10 hover:text-white" data-testid="ai-clear-cancel-button" />}>Cancel</DialogClose>
            <Button onClick={() => clear.mutate()} disabled={clear.isPending} className="bg-[#E50914] text-white hover:bg-[#F40612]" data-testid="ai-clear-confirm-button">
              {clear.isPending ? "Clearing…" : "Clear conversation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
