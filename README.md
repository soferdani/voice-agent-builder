# Voice Agent Builder

Home assignment for Alta — a platform where you chat with an **AI builder** that creates and edits a **voice AI assistant** in natural language. The generated assistant can call leads, qualify them (need / budget / timeline / decision-maker), and book meetings.

## Architecture

```
┌────────────┐   chat    ┌─────────────────┐  REST   ┌─────────┐
│  Next.js   │──────────▶│  Builder agent   │────────▶│  Vapi   │
│  two-pane  │           │ (Claude via      │ create/ │ voice   │
│  UI        │◀──────────│  OpenRouter,     │ update/ │ platform│
│            │  state    │  tool-calling)   │ call    │         │
└────────────┘  polling  └─────────────────┘         └────┬────┘
      ▲                                                    │
      │        canonical spec + leads + call log           │ post-call
      └──────────────  data/state.json  ◀──────────────────┘ analysis
                                                  (qualification, summary)
```

- **Builder agent** (`app/api/chat/route.ts`): LLM with tools — `create_voice_assistant`, `update_voice_assistant`, `list_leads`, `call_lead`. It writes the voice agent's system prompt itself; edits replace the full canonical spec.
- **Voice agent**: hosted on Vapi. Qualification is extracted by Vapi's post-call `analysisPlan` (structured data schema) — no public webhook needed for local dev.
- **State** (`data/state.json`): single source of truth — assistant spec, leads, call log. The UI polls `/api/state`, which also refreshes live call statuses from Vapi.

## Setup

1. `npm install`
2. Fill `.env.local` (see the placeholders in the file):
   - Vapi private + public keys (dashboard.vapi.ai)
   - OpenRouter API key (builder agent)
   - `VAPI_PHONE_NUMBER_ID` — optional, only for real outbound calls (create a free US number in Vapi → Phone Numbers)
3. `npm run dev` → http://localhost:3000

## Demo flow

1. Describe the agent in the left chat (there's a one-click example prompt).
2. Watch the config appear in the right panel; ask for edits in plain language.
3. Test with **Web call** (in-browser, free — no phone number required).
4. Press **Call** on a lead for a real outbound phone call (needs a Vapi number).
5. When the call ends, qualification chips + summary + transcript appear in the Calls section, and the lead's status updates (qualified / not qualified / meeting booked).

## Key trade-offs

- **Managed voice platform (Vapi) over a raw Twilio + STT + LLM + TTS pipeline** — sub-second latency, barge-in and telephony are solved problems; 3 days is better spent on the builder UX.
- **Tool-calling builder over a form/one-shot generator** — the assignment asks for *editing* via natural language; a canonical spec that the builder rewrites makes edits trivial and auditable.
- **Post-call structured analysis over in-call webhooks** — works with zero public infrastructure; the trade is qualification arrives ~30s after the call instead of live.
- **JSON file state over a database** — right-sized for a demo; the store interface is 3 functions and swaps to Postgres trivially.
