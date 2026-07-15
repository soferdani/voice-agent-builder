import { NextResponse } from "next/server";
import { readState, writeState } from "@/lib/store";
import { getCall } from "@/lib/vapi";
import { CallLog, Lead } from "@/lib/types";

export const dynamic = "force-dynamic";

const THIRTY_MINUTES = 30 * 60 * 1000;

function needsRefresh(call: CallLog): boolean {
  if (call.type !== "phone") return false;
  const recent = Date.now() - new Date(call.startedAt).getTime() < THIRTY_MINUTES;
  // Keep polling recent calls until Vapi's post-call analysis lands.
  return call.status !== "ended" ? true : recent && !call.summary;
}

function leadStatusAfterCall(call: CallLog): Lead["status"] {
  const q = call.qualification;
  const meeting = typeof q?.meeting === "string" ? (q.meeting as string).toLowerCase() : "";
  if (meeting.startsWith("booked") || meeting.includes("book")) return "meeting_booked";
  if (q?.qualified === true) return "qualified";
  if (q?.qualified === false) return "not_qualified";
  return "called";
}

export async function GET() {
  const state = readState();
  const toRefresh = state.calls.filter(needsRefresh);

  if (toRefresh.length > 0 && process.env.VAPI_API_KEY) {
    await Promise.all(
      toRefresh.map(async (call) => {
        try {
          const fresh = await getCall(call.id);
          call.status = fresh.status ?? call.status;
          call.endedReason = fresh.endedReason;
          call.transcript = fresh.transcript ?? call.transcript;
          call.summary = fresh.analysis?.summary ?? call.summary;
          call.qualification = fresh.analysis?.structuredData ?? call.qualification;

          if (call.status === "ended" && call.leadId) {
            const lead = state.leads.find((l) => l.id === call.leadId);
            if (lead) lead.status = leadStatusAfterCall(call);
          }
        } catch {
          /* transient — try again on next poll */
        }
      })
    );
    writeState(state);
  }

  return NextResponse.json(state);
}
