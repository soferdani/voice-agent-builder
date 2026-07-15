export type LeadStatus =
  | "new"
  | "calling"
  | "called"
  | "qualified"
  | "not_qualified"
  | "meeting_booked";

export interface Lead {
  id: string;
  name: string;
  phone: string;
  company?: string;
  status: LeadStatus;
  lastCallId?: string;
}

export interface CallLog {
  id: string; // Vapi call id
  leadId?: string;
  type: "phone" | "web";
  startedAt: string;
  status: string; // queued | ringing | in-progress | ended
  endedReason?: string;
  transcript?: string;
  summary?: string;
  qualification?: Record<string, unknown>;
}

// The canonical assistant definition. Vapi's assistant object is derived
// from this on every create/update, so this file is the single source of truth.
export interface AssistantSpec {
  name: string;
  firstMessage: string;
  systemPrompt: string;
  voiceId?: string;
  model?: string;
}

export interface AppState {
  assistantId: string | null;
  spec: AssistantSpec | null;
  leads: Lead[];
  calls: CallLog[];
}
