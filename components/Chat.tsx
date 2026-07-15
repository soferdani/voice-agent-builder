"use client";

import { useEffect, useRef, useState } from "react";

interface Msg {
  role: "user" | "assistant";
  content: string;
  events?: string[];
}

const SUGGESTION =
  'Build an outbound SDR agent named Adam for FleetSense, a company selling fleet-management software to Israeli logistics companies. He qualifies fleet size, budget, timeline and decision maker, then books a 30-minute demo.';

export default function Chat() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-grow the input so long pasted prompts stay fully visible.
  // Scrollbar only appears if the text exceeds the max height.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const MAX = 320;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX)}px`;
    el.style.overflowY = el.scrollHeight > MAX ? "auto" : "hidden";
  }, [input]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.map(({ role, content }) => ({ role, content })),
        }),
      });
      const data = await res.json();
      setMessages([
        ...next,
        {
          role: "assistant",
          content: data.reply ?? `Error: ${data.error ?? "unknown"}`,
          events: data.events,
        },
      ]);
    } catch (e) {
      setMessages([...next, { role: "assistant", content: `Request failed: ${String(e)}` }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-zinc-800 px-5 py-4">
        <h1 className="text-sm font-semibold tracking-wide text-zinc-100">AI Builder</h1>
        <p className="text-xs text-zinc-500">Describe the voice agent you want. Edit it in plain language.</p>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {messages.length === 0 && (
          <button
            onClick={() => send(SUGGESTION)}
            className="w-full rounded-lg border border-dashed border-zinc-700 p-4 text-left text-sm text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"
          >
            Try: “{SUGGESTION}”
          </button>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div
              className={
                m.role === "user"
                  ? "max-w-[85%] rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2.5 text-sm text-white"
                  : "max-w-[85%] rounded-2xl rounded-bl-sm bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100"
              }
            >
              {m.events && m.events.length > 0 && (
                <div className="mb-2 space-y-1">
                  {m.events.map((e, j) => (
                    <div key={j} className="text-xs text-emerald-400">⚙ {e}</div>
                  ))}
                </div>
              )}
              <div className="whitespace-pre-wrap">{m.content}</div>
            </div>
          </div>
        ))}
        {busy && <div className="text-xs text-zinc-500 animate-pulse">builder is working…</div>}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="border-t border-zinc-800 p-4"
      >
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            placeholder="Describe or edit your voice agent…"
            className="flex-1 resize-none overflow-y-hidden rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
