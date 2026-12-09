// Conversation logic for the Palm Crest assistant. Pure functions, no imports: push.mjs inlines them into an n8n Code node.
// Fixed questions; the LLM result (ai) only fills in fields from free text, with regex fallbacks so a take never stalls.

const money = (n) => "AED " + (n >= 1e6 ? +(n / 1e6).toFixed(2) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n));

function budgetFrom(t) {
  const m = String(t).replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(million|mn|m|thousand|k)?\b/i);
  if (!m) return null;
  let n = parseFloat(m[1]);
  const u = (m[2] || "").toLowerCase();
  if (u.startsWith("m")) n *= 1e6;
  else if (u === "k" || u === "thousand") n *= 1e3;
  else if (n < 1000) n *= 1e6; // "budget is 2" means millions here
  return Math.round(n);
}

// Next Saturday 11 AM + 2 PM and Sunday 11 AM, Dubai time (UTC+4, no DST)
function slotsFor(now) {
  const d = new Date(now.getTime() + 4 * 3600e3);
  const k = (6 - d.getUTCDay() + 7) % 7 || 7;
  const at = (days, h) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days, h - 4));
  return [at(k, 11), at(k, 14), at(k + 1, 11)].map((t) => ({ id: "slot_" + t.toISOString(), title: slotLabel(t) }));
}
const slotLabel = (t) => {
  const d = new Date(t.getTime() + 4 * 3600e3);
  const h = d.getUTCHours();
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getUTCDay()] + " " + d.getUTCDate() + " " +
    ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()] + " · " + (h % 12 || 12) + (h < 12 ? " AM" : " PM");
};

// lead: DB row (+ listings array); msg: parsed WhatsApp message; ai: {listing, budget_aed, intent, timeline} or {}
// Returns { update, messages (WhatsApp payloads), log (text per message), alert }
function decide(lead, msg, ai, now) {
  const to = msg.from;
  const L = lead.listings.find((x) => x.id === (lead.listing_id || ai.listing)) ||
    lead.listings.find((x) => new RegExp(x.area.replace(/dubai/i, "").trim(), "i").test(msg.text)) || lead.listings[0];
  const first = (lead.name || "").split(" ")[0];
  const out = [], log = [];
  const say = (body) => { out.push(text(to, body)); log.push(body); };
  const ask = (body, items) => { out.push(buttons(to, body, items)); log.push(body + "  [" + items.map((b) => b.title).join(" | ") + "]"); };
  const up = { listing_id: L.id, agent_name: L.agent_name };

  switch (lead.stage) {
    case "new":
      say(`Hi${first ? " " + first : ""}! I'm Palm Crest Properties' AI assistant. Yes, the ${L.title} in ${L.area} is still available 🙌`);
      L.photos.forEach((p, i) => {
        const cap = i === 0 ? `*${L.title}*\n📍 ${L.area}\n🛏 ${L.beds} bed · 🛁 ${L.baths} bath · ${L.sqft.toLocaleString("en-US")} sq ft\n💰 ${money(Number(L.price_aed))}\n✨ ${L.highlights}` : undefined;
        out.push(image(to, p, cap)); log.push("[photo " + (i + 1) + "]" + (cap ? " " + cap : ""));
      });
      say("I can book you a viewing. Three quick questions first.\n\n1️⃣ What's your budget?");
      return { update: { ...up, stage: "budget" }, messages: out, log };
    case "budget": {
      const b = Number(ai.budget_aed) || budgetFrom(msg.text);
      ask("Thanks! 2️⃣ Are you looking to buy or rent?", [{ id: "buy", title: "Buying" }, { id: "rent", title: "Renting" }]);
      return { update: { ...up, stage: "intent", budget_aed: b || null, budget_text: msg.text }, messages: out, log };
    }
    case "intent": {
      const intent = msg.buttonId === "rent" ? "Renting" : msg.buttonId === "buy" ? "Buying" : ai.intent || (/rent|lease/i.test(msg.text) ? "Renting" : "Buying");
      say("Got it. 3️⃣ And when are you hoping to " + (intent === "Renting" ? "move in?" : "buy?"));
      return { update: { ...up, stage: "timeline", intent }, messages: out, log };
    }
    case "timeline":
      ask(`Perfect, thank you. ${L.agent_name} from our team can show you the apartment at these times. Which suits you?`, slotsFor(now));
      return { update: { ...up, stage: "slots", status: "Qualified", timeline: ai.timeline || msg.text }, messages: out, log };
    case "slots": {
      const slots = slotsFor(now);
      const pick = slots.find((s) => s.id === msg.buttonId || s.title.toLowerCase() === msg.text.toLowerCase());
      if (!pick) { ask("Please tap one of these times and I'll book it:", slots); return { update: up, messages: out, log }; }
      const at = new Date(pick.id.slice(5));
      say(`You're booked ✅\n\n*${pick.title}*\n${L.title}, ${L.area}\n\n${L.agent_name} will meet you there and will message you to confirm. See you then!`);
      return { update: { ...up, stage: "booked", status: "Viewing booked", viewing_at: at.toISOString() }, messages: out, log, alert: true };
    }
    default:
      say(`Your viewing is booked for ${lead.viewing_at ? slotLabel(new Date(lead.viewing_at)) : "the time you picked"}. ${L.agent_name} has your details and will reply here shortly.`);
      return { update: up, messages: out, log };
  }
}

export { money, budgetFrom, slotsFor, slotLabel, decide };
