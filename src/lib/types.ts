export type ProjectStatus = "draft" | "review" | "approved";

export interface Milestone {
  name: string;
  date: string;
  status: "upcoming" | "in_progress" | "complete";
}

export interface BriefContent {
  overview: string;
  objectives: string[];
  scope_of_work: string;
  deliverables: string[];
  pages_and_features: string[];
  content_responsibilities: string;
  timeline_and_milestones: Milestone[];
  acceptance_criteria: string[];
  assumptions: string[];
  open_questions: string[];
}

export interface Project {
  id: string;
  title: string;
  description: string;
  category: string;
  objective: string;
  target_audience: string;
  required_pages: string[];
  important_features: string[];
  deadline: string | null;
  budget: string | null;
  content_responsibilities: string;
  status: ProjectStatus;
  progress: number;
  brief: BriefContent;
  created_at: string;
  updated_at: string;
  share_token: string | null;
}

export interface ProjectListResponse {
  items: Project[];
  total: number;
}

export interface ActivityItem {
  id: string;
  label: string;
  detail: string;
  timestamp: string;
  kind: "created" | "updated" | "review" | "approved" | "shared";
}

export interface ChatMessage {
  id: string;
  project_id: string | null;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface ClearHistoryResponse {
  cleared: number;
}

export interface Template {
  id: string;
  name: string;
  category: string;
  description: string;
  color: string;
  usage_count: number;
  sections: string[];
}

export interface ShareResponse {
  token: string;
  url_path: string;
}
