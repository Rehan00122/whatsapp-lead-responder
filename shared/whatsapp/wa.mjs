// WhatsApp Cloud API helper (official Meta API). Used by Demo 02 and Demo 04.
// Payload builders and parseWebhook are pure and self-contained, so n8n pushes can inline them with fn.toString().
const GRAPH = "https://graph.facebook.com/v23.0";

export const text = (to, body) => ({ messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } });
export const image = (to, link, caption) => ({ messaging_product: "whatsapp", to, type: "image", image: caption ? { link, caption } : { link } });
// WhatsApp allows at most 3 reply buttons, titles up to 20 chars.
export const buttons = (to, body, items) => ({
  messaging_product: "whatsapp", to, type: "interactive",
  interactive: { type: "button", body: { text: body }, action: { buttons: items.slice(0, 3).map((b) => ({ type: "reply", reply: { id: b.id, title: b.title.slice(0, 20) } })) } },
});

// Flattens a webhook POST body into incoming messages: { from, name, id, text, buttonId, at }. Status callbacks are dropped.
export function parseWebhook(body) {
  const out = [];
  for (const entry of body?.entry ?? []) for (const ch of entry.changes ?? []) {
    const v = ch.value ?? {};
    for (const m of v.messages ?? []) {
      const reply = m.interactive?.button_reply ?? m.interactive?.list_reply;
      out.push({
        from: m.from, id: m.id,
        name: (v.contacts ?? []).find((c) => c.wa_id === m.from)?.profile?.name ?? null,
        text: m.text?.body ?? reply?.title ?? m.button?.text ?? "",
        buttonId: reply?.id ?? null,
        at: new Date(Number(m.timestamp) * 1000).toISOString(),
      });
    }
  }
  return out;
}

// Meta's GET handshake: returns the challenge to echo, or null to answer 403.
export const verify = (query, token) => (query["hub.mode"] === "subscribe" && query["hub.verify_token"] === token ? query["hub.challenge"] : null);

export async function send(payload, { token = process.env.WA_TOKEN, phoneNumberId = process.env.WA_PHONE_NUMBER_ID } = {}) {
  const r = await fetch(`${GRAPH}/${phoneNumberId}/messages`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
  const json = await r.json();
  if (!r.ok) throw new Error(`WhatsApp ${r.status}: ${json.error?.message ?? JSON.stringify(json)}`);
  return json;
}
