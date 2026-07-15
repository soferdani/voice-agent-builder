"use client";

import { useEffect, useState } from "react";
import { AppState, CallLog, Lead } from "@/lib/types";
import WebCallButton from "./WebCallButton";

const STATUS_STYLE: Record<Lead["status"], string> = {
  new: "bg-zinc-700 text-zinc-200",
  calling: "bg-amber-600/30 text-amber-300",
  called: "bg-sky-600/30 text-sky-300",
  qualified: "bg-emerald-600/30 text-emerald-300",
  not_qualified: "bg-red-600/30 text-red-300",
  meeting_booked: "bg-indigo-600/30 text-indigo-300",
};

export default function StatePanel() {
  const [state, setState] = useState<AppState | null>(null);
  const [callError, setCallError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    async function poll() {
      try {
        const res = await fetch("/api/state");
        if (alive && res.ok) setState(await res.json());
      } catch {
        /* retry next tick */
      }
    }
    poll();
    const t = setInterval(poll, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  async function callLead(leadId: string) {
    setCallError(null);
    const res = await fetch("/api/call", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leadId }),
    });
    const data = await res.json();
    if (!data.ok) setCallError(data.error ?? "call failed");
  }

  if (!state) return <div className="p-6 text-sm text-zinc-500">loading…</div>;

  return (
    <div className="space-y-6 p-6">
      <Section title="Voice Assistant">
        {state.spec ? (
          <div className="space-y-3">
            <div className="flex items-baseline gap-3">
              <span className="text-lg font-semibold text-zinc-100">{state.spec.name}</span>
              <span className="text-xs text-zinc-500">
                voice: {state.spec.voiceId ?? "Elliot"} · model: {state.spec.model ?? "gpt-4o-mini"}
              </span>
            </div>
            <p className="text-sm text-zinc-300">
              <span className="text-zinc-500">Opens with:</span> “{state.spec.firstMessage}”
            </p>
            <details className="rounded-lg bg-zinc-900 p-3">
              <summary className="cursor-pointer text-xs text-zinc-400">system prompt</summary>
              <pre className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap text-xs text-zinc-400">
                {state.spec.systemPrompt}
              </pre>
            </details>
            {state.assistantId && <WebCallButton assistantId={state.assistantId} />}
          </div>
        ) : (
          <p className="text-sm text-zinc-500">No assistant yet — describe one in the builder chat.</p>
        )}
      </Section>

      <Section title="Leads">
        {callError && <p className="mb-2 text-xs text-red-400">{callError}</p>}
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs text-zinc-500">
              <th className="pb-2 font-normal">Name</th>
              <th className="pb-2 font-normal">Company</th>
              <th className="pb-2 font-normal">Status</th>
              <th className="pb-2 font-normal"></th>
            </tr>
          </thead>
          <tbody>
            {state.leads.map((lead) => (
              <tr key={lead.id} className="border-t border-zinc-800">
                <td className="py-2 text-zinc-200">{lead.name}</td>
                <td className="py-2 text-zinc-400">{lead.company}</td>
                <td className="py-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[lead.status]}`}>
                    {lead.status.replace("_", " ")}
                  </span>
                </td>
                <td className="py-2 text-right">
                  <button
                    onClick={() => callLead(lead.id)}
                    disabled={!state.assistantId || lead.status === "calling"}
                    className="rounded-md bg-zinc-800 px-3 py-1 text-xs text-zinc-200 hover:bg-zinc-700 disabled:opacity-40"
                  >
                    📞 Call
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Calls">
        {state.calls.length === 0 ? (
          <p className="text-sm text-zinc-500">No calls yet.</p>
        ) : (
          <div className="space-y-3">
            {state.calls.map((call) => (
              <CallCard key={call.id} call={call} leads={state.leads} />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">{title}</h2>
      {children}
    </section>
  );
}

function CallCard({ call, leads }: { call: CallLog; leads: Lead[] }) {
  const lead = leads.find((l) => l.id === call.leadId);
  const q = call.qualification as Record<string, unknown> | undefined;
  return (
    <div className="rounded-lg bg-zinc-900 p-3">
      <div className="flex items-center justify-between">
        <span className="text-sm text-zinc-200">{lead?.name ?? "Web test call"}</span>
        <span className="text-xs text-zinc-500">
          {call.status}
          {call.endedReason ? ` · ${call.endedReason}` : ""} · {new Date(call.startedAt).toLocaleTimeString()}
        </span>
      </div>
      {call.summary && <p className="mt-2 text-xs text-zinc-400">{call.summary}</p>}
      {q && (
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(q).map(([k, v]) =>
            v === "" || v === null || v === undefined ? null : (
              <span key={k} className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                {k}: {String(v)}
              </span>
            )
          )}
        </div>
      )}
      {call.transcript && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs text-zinc-500">transcript</summary>
          <pre className="mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap text-xs text-zinc-400">
            {call.transcript}
          </pre>
        </details>
      )}
    </div>
  );
}
