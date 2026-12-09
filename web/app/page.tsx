import { connection } from "next/server";
import { db } from "@/lib/db";
import AutoRefresh from "./AutoRefresh";

// Live DB board: always render on request, no placeholder flash on camera
export const instant = false;

type Lead = {
  id: number; name: string | null; phone: string; status: string; title: string | null; area: string | null; beds: number | null;
  budget_aed: string | null; budget_text: string | null; intent: string | null; timeline: string | null;
  viewing_at: Date | null; agent_name: string | null; created_at: Date; updated_at: Date; reply_secs: number | null;
};

const COLUMNS = [
  { status: "New", tone: "amber" },
  { status: "Qualified", tone: "cyan" },
  { status: "Viewing booked", tone: "blue" },
];
const TZ = "Asia/Dubai";
const time = (d: Date) => d.toLocaleString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit" });
const day = (d: Date) => d.toLocaleString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
const aed = (n: number) => "AED " + (n >= 1e6 ? +(n / 1e6).toFixed(2) + "M" : Math.round(n / 1e3) + "K");

async function load() {
  await connection();
  const { rows } = await db.query<Lead>(`
    SELECT l.*, x.title, x.area, x.beds,
      (SELECT extract(epoch FROM min(o.at) - min(i.at))::int FROM lead_messages i, lead_messages o
        WHERE i.lead_id = l.id AND i.direction = 'in' AND o.lead_id = l.id AND o.direction = 'out') AS reply_secs
    FROM leads l LEFT JOIN listings x ON x.id = l.listing_id
    ORDER BY l.updated_at DESC`);
  return rows;
}

export default async function Leads() {
  const leads = await load();
  const now = Date.now();
  const replies = leads.map((l) => l.reply_secs).filter((s): s is number => s != null);
  return (
    <main className="wrap">
      <AutoRefresh />
      <header className="page-header">
        <div>
          <span className="eyebrow">Palm Crest Properties</span>
          <h1>WhatsApp leads</h1>
          <p className="desc">Answered and qualified by the AI assistant. An agent confirms every viewing.</p>
        </div>
        <div className="stats">
          {replies.length > 0 && (
            <div className="stat">
              <div className="stat-label">Avg first reply</div>
              <div className="stat-value">{Math.round(replies.reduce((a, b) => a + b, 0) / replies.length)}s</div>
            </div>
          )}
          <div className="stat">
            <div className="stat-label">Viewings booked</div>
            <div className="stat-value">{leads.filter((l) => l.status === "Viewing booked").length}</div>
          </div>
        </div>
      </header>

      <div className="board">
        {COLUMNS.map((c) => {
          const items = leads.filter((l) => l.status === c.status);
          return (
            <section className="col" key={c.status}>
              <div className="col-head">
                <span className={`pill tone-${c.tone}`}>{c.status}</span>
                <span className="count">{items.length}</span>
              </div>
              {items.map((l) => (
                // key includes status so a card that changes column mounts fresh and plays its highlight
                <article key={`${l.id}-${l.status}`} className={`lead${now - new Date(l.updated_at).getTime() < 90_000 ? " fresh" : ""}`}>
                  <div className="lead-top">
                    <span className="lead-name">{l.name ?? "+" + l.phone}</span>
                    <span className="lead-time">{time(l.created_at)}</span>
                  </div>
                  {l.title && <div className="lead-listing">{l.area} · {l.beds}BR</div>}
                  <div className="facts">
                    {(l.budget_aed || l.budget_text) && <span className="fact">{l.budget_aed ? aed(Number(l.budget_aed)) : l.budget_text}</span>}
                    {l.intent && <span className="fact">{l.intent}</span>}
                    {l.timeline && <span className="fact">{l.timeline}</span>}
                  </div>
                  {l.viewing_at && <div className="viewing">Viewing {day(l.viewing_at)}</div>}
                  <div className="lead-foot">
                    <span>{l.agent_name ? "Agent: " + l.agent_name : "Unassigned"}</span>
                    {l.reply_secs != null && <span className="speed">Replied in {Math.max(1, l.reply_secs)}s</span>}
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>
      <p className="foot">Times shown in Dubai time</p>
    </main>
  );
}
