import { AssistantSpec } from "./types";

const BASE = "https://api.vapi.ai";

async function vapi<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.VAPI_API_KEY}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Vapi ${init?.method ?? "GET"} ${path} → ${res.status}: ${text}`);
  }
  return (text ? JSON.parse(text) : null) as T;
}

// Post-call analysis: Vapi extracts this from the transcript after every call,
// so lead qualification works without exposing a public webhook endpoint.
const qualificationSchema = {
  type: "object",
  properties: {
    need: { type: "string", description: "What the lead needs, one sentence. Empty if unknown." },
    budget: { type: "string", description: "Any budget signal the lead gave. Empty if none." },
    timeline: { type: "string", description: "When they want to start. Empty if unknown." },
    decision_maker: { type: "boolean", description: "Whether the person can make the buying decision." },
    qualified: { type: "boolean", description: "Overall judgment: is this a qualified lead worth a meeting." },
    meeting: {
      type: "string",
      description: "Meeting outcome: 'booked <day/time>' if agreed, 'declined', or 'follow-up'.",
    },
  },
} as const;

export function buildAssistantPayload(spec: AssistantSpec) {
  return {
    name: spec.name,
    firstMessage: spec.firstMessage,
    model: {
      provider: "openai",
      model: spec.model ?? "gpt-4o-mini",
      messages: [{ role: "system", content: spec.systemPrompt }],
    },
    voice: { provider: "vapi", voiceId: spec.voiceId ?? "Elliot" },
    analysisPlan: {
      summaryPlan: { enabled: true },
      structuredDataPlan: { enabled: true, schema: qualificationSchema },
    },
  };
}

interface VapiAssistant {
  id: string;
}

export interface VapiCall {
  id: string;
  status?: string;
  endedReason?: string;
  transcript?: string;
  analysis?: {
    summary?: string;
    structuredData?: Record<string, unknown>;
  };
}

export function createAssistant(spec: AssistantSpec) {
  return vapi<VapiAssistant>("/assistant", {
    method: "POST",
    body: JSON.stringify(buildAssistantPayload(spec)),
  });
}

export function updateAssistant(id: string, spec: AssistantSpec) {
  return vapi<VapiAssistant>(`/assistant/${id}`, {
    method: "PATCH",
    body: JSON.stringify(buildAssistantPayload(spec)),
  });
}

export function getCall(id: string) {
  return vapi<VapiCall>(`/call/${id}`);
}

export function startPhoneCall(assistantId: string, customerNumber: string) {
  return vapi<VapiCall>("/call", {
    method: "POST",
    body: JSON.stringify({
      assistantId,
      phoneNumberId: process.env.VAPI_PHONE_NUMBER_ID,
      customer: { number: customerNumber },
    }),
  });
}
