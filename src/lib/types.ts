export type ItemStatus = "pending" | "in_progress" | "paused" | "done" | "canceled";
export type WorkflowStyle = "simple" | "balanced" | "strict";

export interface GtdStep {
  id: string;
  title: string;
  done: boolean;
}

export interface GtdList {
  id: string;
  user_id: string;
  slug: string;
  name: string;
  icon: string;
  color: string;
  position: number;
  is_inbox: boolean;
  is_system: boolean;
  parent_id: string | null;
  deleted_at: string | null;
  created_at: string;
}

export interface GtdContext {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface GtdItem {
  id: string;
  user_id: string;
  list_id: string;
  project_id: string | null;
  context_id: string | null;
  title: string;
  notes: string;
  next_action: string;
  status: ItemStatus;
  due_date: string | null;
  waiting_for: string | null;
  is_project: boolean;
  is_important: boolean;
  is_my_day: boolean;
  steps: GtdStep[];
  recurrence: string | null;
  source: string;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserGtdPreferences {
  user_id: string;
  workflow_style: WorkflowStyle;
  custom_ai_rules: string;
  updated_at: string;
}

export interface McpTokenInfo {
  id: string;
  name: string;
  token_prefix: string;
  last_used_at: string | null;
  created_at: string;
}
