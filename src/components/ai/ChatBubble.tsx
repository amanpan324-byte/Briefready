import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertTriangle, Bot, Check, ChevronDown, Copy, RotateCcw, UserRound } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BRIEF_SECTIONS, type BriefSection, type UiMessage } from "@/lib/briefSections";

interface ChatBubbleProps {
  message: UiMessage;
  canAddToBrief: boolean;
  onAddToBrief: (section: BriefSection, content: string) => void;
  onRetry: (text: string) => void;
}

function TypingDots() {
  return (
    <span className="flex items-center gap-1 py-2" data-testid="ai-typing-indicator" aria-label="BriefReady AI is typing">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-1.5 rounded-full bg-violet-300 animate-[briefready-typing_1.2s_ease-in-out_infinite]" style={{ animationDelay: `${i * 0.16}s` }} />
      ))}
    </span>
  );
}

export default function ChatBubble({ message, canAddToBrief, onAddToBrief, onRetry }: ChatBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const tid = `chat-message-${message.role}-${message.id}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  if (message.status === "error") {
    return (
      <div className="flex gap-3" data-testid={tid}>
        <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-red-500/15 text-red-400"><AlertTriangle size={15} /></span>
        <div className="max-w-[85%] rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm leading-6 text-red-100" role="alert" data-testid="ai-error-message">
          <p className="font-semibold text-red-300">No answer this time</p>
          <p className="mt-1" data-testid="ai-error-text">{message.content}</p>
          {message.retryText && (
            <button onClick={() => onRetry(message.retryText ?? "")} className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-400/30 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-500/20" data-testid="ai-retry-button">
              <RotateCcw size={13} /> Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`} data-testid={tid}>
      <span className={`grid h-8 w-8 flex-none place-items-center rounded-lg ${isUser ? "bg-white/10 text-[#B3B3B3]" : "bg-violet-400/15 text-violet-300"}`}>
        {isUser ? <UserRound size={15} /> : <Bot size={15} />}
      </span>
      <div className={`min-w-0 max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-7 ${isUser ? "bg-[#E50914] text-white" : "border border-white/10 bg-[#1C1C1C] text-[#D6D6D6]"}`}>
        {isUser ? (
          <p className="whitespace-pre-wrap" data-testid="chat-message-text">{message.content}</p>
        ) : message.content ? (
          <div className="briefready-markdown" data-testid="chat-message-text">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
            {message.status === "streaming" && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse bg-violet-300" />}
          </div>
        ) : (
          <TypingDots />
        )}
        {message.status === "stopped" && <p className="mt-2 text-xs text-[#8E8E93]" data-testid="ai-stopped-note">Stopped. This partial answer wasn't saved.</p>}
        {!isUser && message.content && message.status !== "streaming" && (
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-white/8 pt-2.5">
            <button onClick={() => void copy()} className="flex items-center gap-1.5 text-xs font-semibold text-[#B3B3B3] hover:text-white" data-testid={`chat-copy-${message.id}`}>
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
            </button>
            {canAddToBrief ? (
              <DropdownMenu>
                <DropdownMenuTrigger className="flex items-center gap-1.5 text-xs font-semibold text-violet-300 outline-none hover:text-white" data-testid={`chat-apply-${message.id}`}>
                  <Check size={13} /> Add suggestion to brief <ChevronDown size={12} />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="border border-white/10 bg-[#1C1C1C] text-white">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="text-[11px] text-[#8E8E93]">Add to section</DropdownMenuLabel>
                    {BRIEF_SECTIONS.map((section) => (
                      <DropdownMenuItem key={section.key} onClick={() => onAddToBrief(section.key, message.content)} data-testid={`chat-apply-section-${section.key}`}>
                        {section.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <button onClick={() => toast.error("Choose a project in “Working on” first")} className="flex items-center gap-1.5 text-xs font-semibold text-violet-300/70 hover:text-white" data-testid={`chat-apply-${message.id}`}>
                <Check size={13} /> Add suggestion to brief
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
