import { readState, updateState } from "./store";
import { startPhoneCall } from "./vapi";

export interface ActionResult {
  ok: boolean;
  error?: string;
  callId?: string;
}

// Shared by the builder agent's call_lead tool and the UI's Call button.
export async function callLead(leadId: string): Promise<ActionResult> {
  const state = readState();
  if (!state.assistantId) {
    return { ok: false, error: "No assistant exists yet — create one in the builder chat first." };
  }
  if (!process.env.VAPI_PHONE_NUMBER_ID) {
    return {
      ok: false,
      error:
        "No VAPI_PHONE_NUMBER_ID configured. Get a free number in the Vapi dashboard (Phone Numbers → Create) and put its ID in .env.local. Until then, test with the Web call button.",
    };
  }
  const lead = state.leads.find((l) => l.id === leadId);
  if (!lead) return { ok: false, error: `Unknown lead id: ${leadId}` };

  const call = await startPhoneCall(state.assistantId, lead.phone);
  updateState((s) => {
    const l = s.leads.find((x) => x.id === leadId);
    if (l) {
      l.status = "calling";
      l.lastCallId = call.id;
    }
    s.calls.unshift({
      id: call.id,
      leadId,
      type: "phone",
      startedAt: new Date().toISOString(),
      status: call.status ?? "queued",
    });
  });
  return { ok: true, callId: call.id };
}
