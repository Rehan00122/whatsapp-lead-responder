# Recording: WhatsApp lead responder (Palm Crest Properties)

Target: **60–90 seconds**. Hook → the buyer's message at 11 PM → instant reply with photos → 3 questions → slot tap → agent's alert → board.

## Before you hit record (5 min)

1. Reset the data:
   ```bash
   npm --prefix web run reset
   ```
2. Start the board: `npm --prefix web run dev -- -p 3002` and open http://localhost:3002 in Chrome. It should show Daniel K. (New) and Priya S. (Qualified) only.
3. WhatsApp on the Mac: open the chat with **+1 555-149-7119** → chat menu → **Clear chat**. Switch WhatsApp to the **light** theme (Settings → Chats → Theme). Rename the contact to **Palm Crest Properties** on your phone so the header doesn't show a +1 555 number.
4. Gmail: delete old "Hot lead" emails.
5. Chrome: light theme, **zoom 125%**, no bookmarks bar, one tab. Mac: Do Not Disturb on, desktop icons hidden.
6. **Split screen**: WhatsApp on the left half, the leads board on the right half. Keep the menu-bar clock visible: it's the "visible speed" proof.
7. One practice run off camera, then reset (steps 1, 3, 4).

## The chat (type exactly, wait for each reply)

| You (buyer) | Assistant |
|---|---|
| **Hi, is the 2-bed in Dubai Marina still available?** | "Hi Rehan! I'm Palm Crest Properties' AI assistant…" + 3 photos with the details + "1️⃣ What's your budget?" |
| **around 2.1 million** | "2️⃣ Are you looking to buy or rent?" [Buying] [Renting] |
| tap **Buying** | "3️⃣ And when are you hoping to buy?" |
| **next month** | "Layla Haddad from our team can show you the apartment at these times" [Sat · 11 AM] [Sat · 2 PM] [Sun · 11 AM] |
| tap **Sat · 11 AM** | "You're booked ✅ …" |

Each reply takes 2–4 seconds. The board card goes New → Qualified (after "next month") → Viewing booked (after the tap).

Then switch to Gmail and open **"Hot lead: Dubai Marina 2BR, budget AED 2.1M, buying, wants viewing Sat 5 Dec · 11 AM"**. Scroll slowly: details → "Assigned to Layla Haddad" → full chat.

## Shot list (edit)

| Time | On screen | Voice-over / caption |
|---|---|---|
| 0–4s | Black card, white text | **"A buyer messages about your listing at 11 PM. Who replies first?"** |
| 4–8s | Split screen, buyer types the first message. Caption: *11:04 PM · agents offline* | "Most agencies reply the next morning. By then the buyer has messaged three others." |
| 8–20s | Reply + 3 photos land within seconds. Zoom on the timestamps. | "Palm Crest's AI assistant answers in seconds, and says it's an AI." |
| 20–45s | Budget, Buying, timeline. Card jumps to **Qualified**. Speed up the typing 2x. | "Three questions every agent asks: budget, buying or renting, timeline." |
| 45–55s | Slot buttons → tap Sat 11 AM → "You're booked" → card jumps to **Viewing booked**, "Replied in 7s" | "The viewing is booked. No back-and-forth." |
| 55–75s | Gmail: "Hot lead" email, scroll to "Assigned to Layla Haddad" and the full chat | "The agent gets a hot-lead alert with the whole chat, and confirms the viewing personally." |
| 75–85s | Board with 3 columns | "Every lead on one board. The AI qualifies, a person closes." |
| 85–90s | End card: name + "Vision Plus Technologies" | "Want this for your agency? Link in comments." |

## Retakes

Clear the WhatsApp chat and send the opening line again: any message with "available" restarts your conversation, and the card goes back to New. Run the full reset (step 1) only if you want the board back to just the two seed leads. Delete the email (step 4).

Don't tap buttons left over from an earlier take. Clear the chat first.

## Known quirks

- Meta's test number only replies to verified phones. If nothing comes back, check the phone is in Try it out → Manage phone number list.
- The first message after a long idle can take a few extra seconds while n8n wakes up. Do the practice run first.
- The slot buttons always show next Saturday and Sunday. Record before Saturday, or the dates move to the following weekend (that's fine).
