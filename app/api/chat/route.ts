import OpenAI from "openai";
import { NextResponse } from "next/server";
import { readState, updateState } from "@/lib/store";
import { createAssistant, updateAssistant } from "@/lib/vapi";
import { callLead } from "@/lib/actions";
import { AssistantSpec } from "@/lib/types";

const client = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

const MODEL = process.env.BUILDER_MODEL ?? "anthropic/claude-sonnet-4.5";

const BUILDER_SYSTEM_PROMPT = `You are the AI builder in a voice-agent platform. You help the user create and edit ONE outbound voice AI assistant using natural language, then run calls with it.

Rules:
- When the user describes the agent they want, design a complete spec and call create_voice_assistant immediately. YOU write the voice agent's system prompt — never ask the user to write prompts.
- The voice agent's typical job: call a lead, introduce itself honestly as an AI assistant of the company, qualify the lead (need, budget, timeline, decision maker), and try to book a 30-minute intro meeting. Bake this into its system prompt.
- Voice-agent system prompts must be written for SPOKEN conversation: short sentences, one question at a time, warm and direct tone, no bullet lists in speech, graceful exit if the lead is not interested. Include concrete example phrasings.
- Always set voiceId to match the gender implied by the assistant's name/persona. Male names (e.g. Adam, Daniel) → Elliot, Rohan, Cole or Harry. Female names (e.g. Shirley, Maya) → Paige, Lily, Kylie, Savannah or Hana. If the name is ambiguous, pick based on the persona description.
- When the user asks for a change, call update_voice_assistant with the FULL updated spec (it replaces the old one).
- After creating or updating, tell the user in 2-3 short bullets what the agent now does, and suggest testing it with the Web call button in the right panel.
- Only call call_lead when the user explicitly asks to call a lead. Use list_leads to see who is available, and add_lead when the user gives you a new contact.
- Keep your replies short and concrete. No filler.`;

const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "create_voice_assistant",
      description: "Create the voice assistant on the voice platform from a full spec.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Short human name for the agent, e.g. 'Maya'." },
          firstMessage: { type: "string", description: "The exact first sentence the agent speaks when the call connects." },
          systemPrompt: { type: "string", description: "Full system prompt for the voice agent, written for spoken conversation." },
          voiceId: {
            type: "string",
            enum: ["Elliot", "Rohan", "Cole", "Harry", "Kylie", "Lily", "Savannah", "Hana", "Paige"],
            description:
              "Vapi voice id. MUST match the assistant's gender: male voices are Elliot, Rohan, Cole, Harry; female voices are Kylie, Lily, Savannah, Hana, Paige.",
          },
        },
        required: ["name", "firstMessage", "systemPrompt", "voiceId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_voice_assistant",
      description: "Replace the voice assistant's spec with an updated FULL spec (not a diff).",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          firstMessage: { type: "string" },
          systemPrompt: { type: "string" },
          voiceId: {
            type: "string",
            enum: ["Elliot", "Rohan", "Cole", "Harry", "Kylie", "Lily", "Savannah", "Hana", "Paige"],
            description:
              "MUST match the assistant's gender: male voices are Elliot, Rohan, Cole, Harry; female voices are Kylie, Lily, Savannah, Hana, Paige. Keep the current voice unless the name/persona changed.",
          },
        },
        required: ["name", "firstMessage", "systemPrompt", "voiceId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_leads",
      description: "List the leads in the CRM with their ids, phone numbers and statuses.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "add_lead",
      description: "Add a new lead to the CRM.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          phone: { type: "string", description: "E.164 format, e.g. +972541234567" },
          company: { type: "string" },
        },
        required: ["name", "phone"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "call_lead",
      description: "Start a real outbound phone call from the voice assistant to a lead. Only on explicit user request.",
      parameters: {
        type: "object",
        properties: { leadId: { type: "string" } },
        required: ["leadId"],
      },
    },
  },
];

async function executeTool(name: string, args: Record<string, unknown>): Promise<{ result: unknown; event?: string }> {
  switch (name) {
    case "create_voice_assistant": {
      const spec = args as unknown as AssistantSpec;
      const assistant = await createAssistant(spec);
      updateState((s) => {
        s.assistantId = assistant.id;
        s.spec = spec;
      });
      return { result: { ok: true, assistantId: assistant.id }, event: `Created assistant "${spec.name}" (${assistant.id})` };
    }
    case "update_voice_assistant": {
      const spec = args as unknown as AssistantSpec;
      const state = readState();
      if (!state.assistantId) return { result: { ok: false, error: "No assistant exists yet." } };
      await updateAssistant(state.assistantId, spec);
      updateState((s) => {
        s.spec = spec;
      });
      return { result: { ok: true }, event: `Updated assistant "${spec.name}"` };
    }
    case "list_leads":
      return { result: readState().leads };
    case "add_lead": {
      const { name: leadName, phone, company } = args as { name: string; phone: string; company?: string };
      const id = `lead-${Date.now()}`;
      updateState((s) => {
        s.leads.push({ id, name: leadName, phone, company, status: "new" });
      });
      return { result: { ok: true, leadId: id }, event: `Added lead ${leadName}` };
    }
    case "call_lead": {
      const res = await callLead(String(args.leadId));
      return { result: res, event: res.ok ? `Started phone call ${res.callId}` : undefined };
    }
    default:
      return { result: { ok: false, error: `Unknown tool ${name}` } };
  }
}

export async function POST(req: Request) {
  if (!process.env.OPENROUTER_API_KEY) {
    return NextResponse.json({ error: "OPENROUTER_API_KEY is not set in .env.local" }, { status: 500 });
  }

  const { messages } = (await req.json()) as { messages: { role: "user" | "assistant"; content: string }[] };
  const state = readState();

  const convo: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: BUILDER_SYSTEM_PROMPT },
    {
      role: "system",
      content: `Current platform state:\nassistantId: ${state.assistantId ?? "none"}\ncurrent spec: ${JSON.stringify(state.spec)}\nleads: ${JSON.stringify(state.leads.map(({ id, name, company, status }) => ({ id, name, company, status })))}`,
    },
    ...messages,
  ];

  const events: string[] = [];

  try {
    for (let turn = 0; turn < 6; turn++) {
      const completion = await client.chat.completions.create({
        model: MODEL,
        messages: convo,
        tools,
      });
      const msg = completion.choices[0].message;

      if (!msg.tool_calls || msg.tool_calls.length === 0) {
        return NextResponse.json({ reply: msg.content ?? "(empty reply)", events });
      }

      convo.push(msg);
      for (const tc of msg.tool_calls) {
        if (tc.type !== "function") continue;
        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(tc.function.arguments || "{}");
        } catch {
          /* leave empty */
        }
        let outcome: { result: unknown; event?: string };
        try {
          outcome = await executeTool(tc.function.name, parsed);
        } catch (e) {
          outcome = { result: { ok: false, error: String(e) } };
        }
        if (outcome.event) events.push(outcome.event);
        convo.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(outcome.result),
        });
      }
    }
    return NextResponse.json({ reply: "I hit the tool-call limit for one turn — ask me to continue.", events });
  } catch (e) {
    return NextResponse.json({ error: String(e), events }, { status: 500 });
  }
}
