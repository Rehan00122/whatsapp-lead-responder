// Self-check: node n8n/flow.test.mjs
import assert from "node:assert/strict";
import * as wa from "../shared/whatsapp/wa.mjs";
import { budgetFrom, slotsFor, money } from "./flow.mjs";

Object.assign(globalThis, wa); // decide() expects text/image/buttons in scope, as in n8n
const { decide } = await import("./flow.mjs");

assert.equal(budgetFrom("around 2 million"), 2e6);
assert.equal(budgetFrom("AED 2.1M"), 2.1e6);
assert.equal(budgetFrom("2,100,000"), 2.1e6);
assert.equal(budgetFrom("800k"), 8e5);
assert.equal(budgetFrom("no idea"), null);
assert.equal(money(2150000), "AED 2.15M");

// Wed 2 Dec 2026 22:00 Dubai -> Sat 5 Dec
const now = new Date("2026-12-02T18:00:00Z");
const s = slotsFor(now);
assert.deepEqual(s.map((x) => x.title), ["Sat 5 Dec · 11 AM", "Sat 5 Dec · 2 PM", "Sun 6 Dec · 11 AM"]);
assert.equal(s[0].id, "slot_2026-12-05T07:00:00.000Z");
assert.ok(s.every((x) => x.title.length <= 20));

const listings = [
  { id: "downtown-1br", title: "1-bed", area: "Downtown Dubai", photos: ["a"], agent_name: "Omar", beds: 1, baths: 1, sqft: 800, price_aed: "1650000", highlights: "x" },
  { id: "marina-2br", title: "2-bed apartment", area: "Dubai Marina", photos: ["p1", "p2", "p3"], agent_name: "Layla Haddad", beds: 2, baths: 2, sqft: 1180, price_aed: "2150000", highlights: "view" },
];
const msg = (text, buttonId = null) => ({ from: "971500000001", text, buttonId });
let lead = { stage: "new", name: "Ahmed Khan", listings };

let r = decide(lead, msg("Hi, is the 2-bed in Dubai Marina still available?"), {}, now);
assert.equal(r.update.listing_id, "marina-2br"); // keyword fallback when the LLM is down
assert.equal(r.messages.length, 5);
assert.match(r.log[0], /AI assistant/);
lead = { ...lead, ...r.update };

r = decide(lead, msg("around 2.1 million"), {}, now);
assert.equal(r.update.budget_aed, 2.1e6);
assert.equal(r.messages[0].type, "interactive");
lead = { ...lead, ...r.update };

r = decide(lead, msg("Buying", "buy"), {}, now);
assert.equal(r.update.intent, "Buying");
lead = { ...lead, ...r.update };

r = decide(lead, msg("next month or so"), { timeline: "Within 1 month" }, now);
assert.equal(r.update.status, "Qualified");
assert.equal(r.update.timeline, "Within 1 month");
lead = { ...lead, ...r.update };

r = decide(lead, msg("what?"), {}, now);
assert.ok(!r.alert && r.update.stage === undefined); // re-asks, no state change

r = decide(lead, msg("Sat 5 Dec · 11 AM", s[0].id), {}, now);
assert.equal(r.update.status, "Viewing booked");
assert.equal(r.update.viewing_at, "2026-12-05T07:00:00.000Z");
assert.ok(r.alert);
console.log("flow ok");
