// Builds the Demo 02 n8n workflow and creates/updates it on your n8n by name.
// Usage (from repo root): node --env-file=.env n8n/push.mjs [--activate]
// Copies WA_TOKEN and ANTHROPIC_API_KEY from .env into n8n credentials "PC WhatsApp" / "PC Anthropic" (recreated each run,
// because the Meta test token expires daily). Postgres and Resend reuse Demo 01's "HP Postgres (Supabase)" / "HP Resend".
import { randomUUID } from "node:crypto";
import * as wa from "../shared/whatsapp/wa.mjs";
import * as flow from "./flow.mjs";

const env = process.env;
const BASE = (env.N8N_BASE_URL || "").replace(/\/$/, "");
for (const k of ["N8N_BASE_URL", "N8N_API_KEY", "WA_VERIFY_TOKEN", "WA_PHONE_NUMBER_ID", "WA_TOKEN"]) if (!env[k]) throw new Error(`Set ${k} in .env`);

const api = async (method, path, body) => {
  const r = await fetch(`${BASE}/api/v1${path}`, {
    method, headers: { "X-N8N-API-KEY": env.N8N_API_KEY, "Content-Type": "application/json" }, body: body && JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : {};
};

// ---------- credentials ----------
const creds = (await api("GET", "/credentials?limit=100")).data;
async function headerCred(name, header, value) {
  for (const c of creds.filter((c) => c.name === name)) await api("DELETE", `/credentials/${c.id}`);
  if (!value) return console.warn(`! ${name}: no value in .env, node left unconfigured`);
  const c = await api("POST", "/credentials", { name, type: "httpHeaderAuth", data: { name: header, value } });
  return { httpHeaderAuth: { id: c.id, name } };
}
const byName = (name, type) => {
  const c = creds.find((c) => c.name === name);
  if (!c) console.warn(`! credential "${name}" not found`);
  return c && { [type]: { id: c.id, name } };
};
const CRED = {
  wa: await headerCred("PC WhatsApp", "Authorization", `Bearer ${env.WA_TOKEN}`),
  ai: await headerCred("PC Anthropic", "x-api-key", env.ANTHROPIC_API_KEY),
  pg: byName("HP Postgres (Supabase)", "postgres"),
  resend: byName("HP Resend", "httpHeaderAuth"),
};

// ---------- helpers ----------
const node = (name, type, typeVersion, position, parameters, extra = {}) => ({ id: randomUUID(), name, type, typeVersion, position, parameters, ...extra });
const code = (name, position, jsCode, extra) => node(name, "n8n-nodes-base.code", 2, position, { jsCode }, extra);
const pgq = (name, position, query, params, extra = {}) => node(name, "n8n-nodes-base.postgres", 2.5, position,
  { operation: "executeQuery", query, options: { queryReplacement: `={{ ${params} }}` } }, { credentials: CRED.pg, ...extra });
const link = (pairs) => {
  const c = {};
  for (const [from, to, out = 0] of pairs) {
    c[from] ??= { main: [] };
    while (c[from].main.length <= out) c[from].main.push([]);
    c[from].main[out].push({ node: to, type: "main", index: 0 });
  }
  return c;
};
const inline = (mod, names) => names.map((n) => `const ${n} = ${mod[n].toString()};`).join("\n");
const PATH = "pc-whatsapp";
const ALERT_TO = env.AGENT_EMAIL || env.LAWYER_EMAIL || "";

const wf = {
  name: "Demo02 · Palm Crest · WhatsApp lead responder",
  nodes: [
    // Meta's one-time GET handshake
    node("Meta verify (GET)", "n8n-nodes-base.webhook", 2, [0, 0], { httpMethod: "GET", path: PATH, responseMode: "responseNode", options: {} }, { webhookId: randomUUID() }),
    code("Check token", [220, 0], `const verify = ${wa.verify.toString()};\nreturn [{ json: { challenge: verify($json.query, ${JSON.stringify(env.WA_VERIFY_TOKEN)}) } }];`),
    node("Answer Meta", "n8n-nodes-base.respondToWebhook", 1.1, [440, 0], {
      respondWith: "text", responseBody: "={{ $json.challenge ?? 'forbidden' }}", options: { responseCode: "={{ $json.challenge ? 200 : 403 }}" },
    }),

    // Incoming messages. shortcut: no X-Hub-Signature-256 check (test number only reaches verified phones); add it with the app secret before real use.
    node("WhatsApp message (POST)", "n8n-nodes-base.webhook", 2, [0, 300], { httpMethod: "POST", path: PATH, responseMode: "onReceived", options: {} }, { webhookId: randomUUID() }),
    // shortcut: handles the first message of a webhook batch only; Meta sends one per POST in practice
    code("Parse", [220, 300], `const parseWebhook = ${wa.parseWebhook.toString()};\nconst m = parseWebhook($json.body)[0];\nreturn m ? [{ json: m }] : [];`),
    // A new "…still available?" enquiry restarts that phone's conversation, so retakes work without a reset.
    pgq("Load lead", [440, 300], `WITH l AS (
  INSERT INTO leads (phone, name) VALUES ($1, NULLIF($2, ''))
  ON CONFLICT (phone) DO UPDATE SET name = COALESCE(leads.name, EXCLUDED.name), updated_at = now(),
    stage = CASE WHEN $3 ~* 'available' THEN 'new' ELSE leads.stage END,
    status = CASE WHEN $3 ~* 'available' THEN 'New' ELSE leads.status END,
    created_at = CASE WHEN $3 ~* 'available' THEN now() ELSE leads.created_at END,
    listing_id = CASE WHEN $3 ~* 'available' THEN NULL ELSE leads.listing_id END,
    budget_aed = CASE WHEN $3 ~* 'available' THEN NULL ELSE leads.budget_aed END,
    budget_text = CASE WHEN $3 ~* 'available' THEN NULL ELSE leads.budget_text END,
    intent = CASE WHEN $3 ~* 'available' THEN NULL ELSE leads.intent END,
    timeline = CASE WHEN $3 ~* 'available' THEN NULL ELSE leads.timeline END,
    viewing_at = CASE WHEN $3 ~* 'available' THEN NULL ELSE leads.viewing_at END
  RETURNING *
), d AS (
  -- runs on the pre-statement snapshot, so it removes only the old chat, not the message inserted below
  DELETE FROM lead_messages WHERE $3 ~* 'available' AND lead_id = (SELECT id FROM l)
), m AS (
  INSERT INTO lead_messages (lead_id, direction, body, wa_id, at) SELECT id, 'in', $3, $4, $5::timestamptz FROM l
  ON CONFLICT (wa_id) DO NOTHING RETURNING id
)
SELECT l.*, (SELECT count(*) FROM m)::int AS is_new, (SELECT json_agg(x) FROM listings x) AS listings FROM l`,
      "[ $json.from, $json.name ?? '', $json.text, $json.id, $json.at ]"),
    node("Needs AI?", "n8n-nodes-base.if", 2.2, [660, 300], {
      conditions: {
        options: { caseSensitive: true, typeValidation: "loose", version: 2 }, combinator: "and",
        conditions: [{ id: randomUUID(), operator: { type: "boolean", operation: "true", singleValue: true },
          leftValue: "={{ $json.is_new > 0 && !$('Parse').first().json.buttonId && ['new','budget','intent','timeline'].includes($json.stage) }}", rightValue: "" }],
      },
      options: {},
    }),
    node("Claude parse", "n8n-nodes-base.httpRequest", 4.2, [880, 200], {
      method: "POST", url: "https://api.anthropic.com/v1/messages",
      authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
      sendHeaders: true, headerParameters: { parameters: [{ name: "anthropic-version", value: "2023-06-01" }] },
      sendBody: true, specifyBody: "json",
      jsonBody: `={{ JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 200,
  system: 'You read one WhatsApp message a property buyer sent to a Dubai real estate agency. The agency just asked them about: ' + $json.stage + '. Reply with JSON only, no prose: {"listing": one of [' + $json.listings.map(x => '"' + x.id + '" (' + x.title + ', ' + x.area + ')').join(', ') + '] or null, "budget_aed": integer or null (e.g. "around 2 million" -> 2000000, "2.1M" -> 2100000), "intent": "Buying" or "Renting" or null, "timeline": a short phrase like "Within 1 month" or null}',
  messages: [{ role: 'user', content: $('Parse').first().json.text }] }) }}`,
      options: { timeout: 8000 },
    }, { credentials: CRED.ai, onError: "continueRegularOutput" }),
    code("Decide", [1100, 300], `${inline(wa, ["text", "image", "buttons"])}
${inline(flow, ["money", "budgetFrom", "slotLabel", "slotsFor", "decide"])}
const lead = $('Load lead').first().json;
if (!lead.is_new) return []; // Meta retry of a message we already handled
let ai = {};
try { ai = JSON.parse($('Claude parse').first().json.content[0].text.match(/\\{[\\s\\S]*\\}/)[0]); } catch (e) {} // LLM skipped or failed: regex fallbacks
const r = decide(lead, $('Parse').first().json, ai, new Date());
return [{ json: { ...r, leadId: lead.id } }];`),
    code("One item per message", [1320, 300], "return $json.messages.map(m => ({ json: m }));"),
    node("Send WhatsApp", "n8n-nodes-base.httpRequest", 4.2, [1540, 300], {
      method: "POST", url: `https://graph.facebook.com/v23.0/${env.WA_PHONE_NUMBER_ID}/messages`,
      authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
      sendBody: true, specifyBody: "json", jsonBody: "={{ JSON.stringify($json) }}",
      // in order, with a gap so photos land before the next question
      options: { batching: { batch: { batchSize: 1, batchInterval: 600 } } },
    }, { credentials: CRED.wa, retryOnFail: true, maxTries: 3, waitBetweenTries: 1000 }),
    pgq("Save lead", [1760, 300], `WITH u AS (
  UPDATE leads SET listing_id = COALESCE($2, listing_id), agent_name = COALESCE($3, agent_name), stage = COALESCE($4, stage), status = COALESCE($5, status),
    budget_aed = COALESCE($6::bigint, budget_aed), budget_text = COALESCE($7, budget_text), intent = COALESCE($8, intent), timeline = COALESCE($9, timeline),
    viewing_at = COALESCE($10::timestamptz, viewing_at), updated_at = now()
  WHERE id = $1 RETURNING id
), o AS (
  INSERT INTO lead_messages (lead_id, direction, body) SELECT u.id, 'out', x FROM u, json_array_elements_text($11::json) x RETURNING id
)
SELECT (SELECT count(*) FROM o)::int AS logged`,
      "(u => [ $('Decide').first().json.leadId, u.listing_id ?? null, u.agent_name ?? null, u.stage ?? null, u.status ?? null, u.budget_aed ?? null, u.budget_text ?? null, u.intent ?? null, u.timeline ?? null, u.viewing_at ?? null, JSON.stringify($('Decide').first().json.log) ])($('Decide').first().json.update)",
      { executeOnce: true }),
    node("Booked?", "n8n-nodes-base.if", 2.2, [1980, 300], {
      conditions: {
        options: { caseSensitive: true, typeValidation: "loose", version: 2 }, combinator: "and",
        conditions: [{ id: randomUUID(), operator: { type: "boolean", operation: "true", singleValue: true }, leftValue: "={{ !!$('Decide').first().json.alert }}", rightValue: "" }],
      },
      options: {},
    }),
    pgq("Load chat", [2200, 300], `SELECT l.*, x.title, x.area, x.beds, (SELECT json_agg(m ORDER BY m.at, m.id) FROM lead_messages m WHERE m.lead_id = l.id) AS chat
FROM leads l JOIN listings x ON x.id = l.listing_id WHERE l.id = $1`, "[ $('Decide').first().json.leadId ]"),
    code("Build alert", [2420, 300], `${inline(flow, ["money", "slotLabel"])}
const r = $json;
const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const when = slotLabel(new Date(r.viewing_at));
const short = r.area + ' ' + r.beds + 'BR';
const subject = 'Hot lead: ' + short + ', budget ' + (r.budget_aed ? money(Number(r.budget_aed)) : r.budget_text) + ', ' + (r.intent || '').toLowerCase() + ', wants viewing ' + when;
const t = d => new Date(d).toLocaleTimeString('en-GB', { timeZone: 'Asia/Dubai', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const first = r.chat.find(m => m.direction === 'in'), reply = r.chat.find(m => m.direction === 'out');
const secs = first && reply ? Math.max(1, Math.round((new Date(reply.at) - new Date(first.at)) / 1000)) : null;
const row = (k, v) => '<tr><td style="padding:6px 16px 6px 0;color:#71717a">' + k + '</td><td style="padding:6px 0"><b>' + esc(v) + '</b></td></tr>';
const chat = r.chat.map(m => '<div style="margin:6px 0;text-align:' + (m.direction === 'in' ? 'left' : 'right') + '"><span style="display:inline-block;max-width:80%;white-space:pre-wrap;text-align:left;padding:8px 12px;border-radius:12px;background:' + (m.direction === 'in' ? '#f4f4f5' : '#f0efff') + '"><small style="color:#71717a">' + (m.direction === 'in' ? esc(r.name || 'Buyer') : 'AI assistant') + ' · ' + t(m.at) + '</small><br>' + esc(m.body) + '</span></div>').join('');
const html = '<div style="font-family:Arial,sans-serif;font-size:16px;color:#27272a;max-width:640px">'
  + '<p style="color:#5b4cf5;font-weight:bold;margin:0">Palm Crest Properties</p>'
  + '<h2 style="margin:4px 0 16px">' + esc(subject) + '</h2>'
  + '<p style="background:#f0efff;padding:12px 16px;border-radius:8px">Assigned to <b>' + esc(r.agent_name) + '</b>. Please confirm the viewing with the buyer on WhatsApp.' + (secs ? ' First reply went out ' + secs + 's after their message.' : '') + '</p>'
  + '<table>' + row('Buyer', r.name || '') + row('WhatsApp', '+' + r.phone) + row('Listing', r.title + ', ' + r.area) + row('Budget', r.budget_aed ? money(Number(r.budget_aed)) + ' (said: "' + r.budget_text + '")' : r.budget_text) + row('Buying or renting', r.intent) + row('Timeline', r.timeline) + row('Viewing', when + ' (Dubai time)') + '</table>'
  + '<h3>Full WhatsApp chat</h3>' + chat
  + '<p style="margin-top:20px;color:#71717a">Qualified by Palm Crest\\'s AI assistant. An agent confirms every viewing.</p></div>';
return [{ json: { from: 'Palm Crest Leads <onboarding@resend.dev>', to: [${JSON.stringify(ALERT_TO)}], subject, html } }];`),
    node("Email agent (Resend)", "n8n-nodes-base.httpRequest", 4.2, [2640, 300], {
      method: "POST", url: "https://api.resend.com/emails",
      authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
      sendBody: true, specifyBody: "json", jsonBody: "={{ JSON.stringify($json) }}", options: {},
    }, { credentials: CRED.resend, retryOnFail: true, maxTries: 3, waitBetweenTries: 1000 }),
  ],
  connections: link([
    ["Meta verify (GET)", "Check token"], ["Check token", "Answer Meta"],
    ["WhatsApp message (POST)", "Parse"], ["Parse", "Load lead"], ["Load lead", "Needs AI?"],
    ["Needs AI?", "Claude parse", 0], ["Needs AI?", "Decide", 1], ["Claude parse", "Decide"],
    ["Decide", "One item per message"], ["One item per message", "Send WhatsApp"], ["Send WhatsApp", "Save lead"],
    ["Save lead", "Booked?"], ["Booked?", "Load chat", 0], ["Load chat", "Build alert"], ["Build alert", "Email agent (Resend)"],
  ]),
  settings: { executionOrder: "v1" },
};
for (const n of wf.nodes) if (!n.credentials) delete n.credentials;

const found = (await api("GET", "/workflows?limit=250")).data.find((w) => w.name === wf.name);
const saved = found ? await api("PUT", `/workflows/${found.id}`, wf) : await api("POST", "/workflows", wf);
console.log(`${found ? "updated" : "created"}: ${wf.name} (${saved.id})`);
if (process.argv.includes("--activate")) { await api("POST", `/workflows/${saved.id}/activate`); console.log("  activated"); }
console.log(`Callback URL: ${BASE}/webhook/${PATH}`);
