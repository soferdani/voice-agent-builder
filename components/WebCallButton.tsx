"use client";

import { useEffect, useRef, useState } from "react";
import Vapi from "@vapi-ai/web";

type CallStatus = "idle" | "connecting" | "live" | "error";

interface TranscriptLine {
  role: string;
  text: string;
}

export default function WebCallButton({ assistantId }: { assistantId: string }) {
  const vapiRef = useRef<Vapi | null>(null);
  const [status, setStatus] = useState<CallStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
    if (!key) return;
    const vapi = new Vapi(key);
    vapiRef.current = vapi;

    vapi.on("call-start", () => setStatus("live"));
    vapi.on("call-end", () => setStatus("idle"));
    vapi.on("error", (e: unknown) => {
      setStatus("error");
      setError(typeof e === "string" ? e : JSON.stringify(e));
    });
    vapi.on("message", (m: { type?: string; role?: string; transcriptType?: string; transcript?: string }) => {
      if (m?.type === "transcript" && m.transcriptType === "final" && m.transcript) {
        setTranscript((t) => [...t.slice(-8), { role: m.role ?? "?", text: m.transcript! }]);
      }
    });

    return () => {
      vapi.stop();
      vapiRef.current = null;
    };
  }, []);

  if (!process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY) {
    return (
      <p className="text-xs text-amber-400">
        Set NEXT_PUBLIC_VAPI_PUBLIC_KEY in .env.local to enable in-browser test calls.
      </p>
    );
  }

  function toggle() {
    if (!vapiRef.current) return;
    if (status === "live" || status === "connecting") {
      vapiRef.current.stop();
      setStatus("idle");
    } else {
      setError(null);
      setTranscript([]);
      setStatus("connecting");
      vapiRef.current.start(assistantId);
    }
  }

  return (
    <div className="space-y-2">
      <button
        onClick={toggle}
        className={
          status === "live"
            ? "rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
            : "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        }
        disabled={status === "connecting"}
      >
        {status === "live" ? "■ End web call" : status === "connecting" ? "Connecting…" : "▶ Web call (test in browser)"}
      </button>
      {status === "error" && <p className="text-xs text-red-400">{error}</p>}
      {transcript.length > 0 && (
        <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg bg-zinc-900 p-3">
          {transcript.map((l, i) => (
            <p key={i} className="text-xs text-zinc-300">
              <span className={l.role === "assistant" ? "text-indigo-400" : "text-emerald-400"}>
                {l.role === "assistant" ? "agent" : "you"}:
              </span>{" "}
              {l.text}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
