# Demo 02: WhatsApp lead responder (Palm Crest Properties)

A buyer messages about a listing on WhatsApp. Palm Crest's AI assistant replies within seconds with photos and details, asks 3 fixed questions (budget, buying or renting, timeline), offers viewing slots as buttons, and books one. The listing agent gets a "Hot lead" email with the full chat, and the leads board moves the card New → Qualified → Viewing booked.

Fictional brand, fictional listings, free Unsplash photos.

## How it works

```
Buyer's WhatsApp ──> Meta Cloud API ──> n8n webhook /webhook/pc-whatsapp
                                          │  Postgres: lead state per phone (Supabase)
                                          │  Claude Haiku: reads free-text answers (optional, regex fallback)
                                          │  Decide: next fixed question (n8n/flow.mjs)
                                          ├─> Cloud API: text, photos, reply buttons
                                          └─> booked? Resend email to the agent
Leads board (Next.js, localhost:3002) reads the same Postgres tables, refreshes every 2 s.
```

| Path | What |
|---|---|
| `n8n/flow.mjs` | The conversation: pure functions, inlined into the n8n Code node by `push.mjs` |
| `n8n/flow.test.mjs` | Self-check for the conversation logic |
| `n8n/push.mjs` | Creates/updates the n8n workflow and its credentials from `.env` |
| `shared/whatsapp/wa.mjs` | Cloud API helper (send text/image/buttons, parse webhook, verify), reused by Demo 04 |
| `seed/` | Schema, 3 listings, 2 older leads so the board isn't empty |
| `web/` | Leads board (one page) and `npm run reset` |

## Setup (done once)

1. **Meta** (a Meta developer app with the WhatsApp product added):
   - WhatsApp test number +1 555-149-7119 (`WA_PHONE_NUMBER_ID`). It's registered with a 2-step PIN stored in `.env` as `WA_PIN`.
   - Token: a system user with the "Test WhatsApp Account" assigned (full control), token with `whatsapp_business_messaging` + `whatsapp_business_management`, never expires → `WA_TOKEN`.
   - Webhooks → Whatsapp Business Account: callback `https://<your-n8n-host>/webhook/pc-whatsapp`, verify token = `WA_VERIFY_TOKEN`, field **messages** subscribed. The app is also subscribed to the WhatsApp account (`POST /<WABA_ID>/subscribed_apps`).
   - A test number only replies to verified recipients (Try it out → Recipient → Manage phone number list). Add your own phone there.
2. **n8n**: from the repo root
   ```bash
   node --env-file=.env n8n/push.mjs --activate
   ```
   Re-run after changing `flow.mjs` or any token. It recreates the credentials "PC WhatsApp" and "PC Anthropic" from `.env`, and reuses Demo 01's "HP Postgres (Supabase)" and "HP Resend".
3. **Board**: `cd web && npm install`, and create `web/.env.local` with `DATABASE_URL=` (same value as the root `.env`).

`ANTHROPIC_API_KEY` is optional. Without it, budgets are parsed by pattern ("2.1M", "around 2 million") and the timeline is shown in the buyer's own words.

## Run

```bash
npm --prefix web run dev -- -p 3002
```

Open http://localhost:3002, then message +1 555-149-7119 from a verified phone: "Hi, is the 2-bed in Dubai Marina still available?"

## Reset between takes

```bash
npm --prefix web run reset
```

This recreates the tables and the seed. WhatsApp chats can't be deleted through the API: clear the chat on the phone (chat menu → Clear chat), and delete the old "Hot lead" emails.

## Self-check

```bash
node n8n/flow.test.mjs
```

## Known limits (demo shortcuts)

- No `X-Hub-Signature-256` check on incoming webhooks (needs the app secret). Add it before any real use.
- One lead per phone. Any message containing "available" restarts that phone's conversation from scratch (clears its answers and chat). Other messages after "booked" get a "your viewing is booked" reply.
- Every answer is accepted as-is and moves to the next question. Answering out of order (e.g. re-sending the opening line mid-chat) gives odd results; just send the opening line again to restart.
- The "Replied in Xs" on the board is measured until all 5 opening messages (3 photos) have been sent, so it reads a little slower than the first text.
- Slots are fixed: next Saturday 11 AM / 2 PM and Sunday 11 AM, Dubai time. There's no calendar check.
