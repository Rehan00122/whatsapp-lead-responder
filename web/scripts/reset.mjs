// Reset demo data between takes: recreate tables and load the seed listings + two older leads.
// Usage: npm run reset   (reads web/.env.local and the repo-root .env)
// WhatsApp chats on the phone can't be deleted through the API: clear the chat on the phone by hand before a take.
import { readFileSync } from "node:fs";
import pg from "pg";

const seed = new URL("../../seed/", import.meta.url);
const sql = ["schema.sql", "listings.sql"].map((f) => readFileSync(new URL(f, seed), "utf8")).join("\n");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(sql);
const { rows } = await client.query("SELECT (SELECT count(*) FROM listings)::int AS l, (SELECT count(*) FROM leads)::int AS n");
console.log(`Database reset: ${rows[0].l} listings, ${rows[0].n} seed leads`);
await client.end();
