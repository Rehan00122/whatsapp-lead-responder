-- Demo 02 · Palm Crest Properties. Recreated by `npm run reset`.
DROP TABLE IF EXISTS lead_messages, leads, listings CASCADE;

CREATE TABLE listings (
  id          text PRIMARY KEY,           -- slug the LLM picks from
  title       text NOT NULL,
  area        text NOT NULL,
  beds        int  NOT NULL,
  baths       int  NOT NULL,
  sqft        int  NOT NULL,
  price_aed   bigint NOT NULL,
  highlights  text NOT NULL,
  photos      text[] NOT NULL,            -- public URLs, WhatsApp fetches them
  agent_name  text NOT NULL
);

CREATE TABLE leads (
  id          serial PRIMARY KEY,
  phone       text UNIQUE NOT NULL,
  name        text,
  listing_id  text REFERENCES listings(id),
  stage       text NOT NULL DEFAULT 'new',        -- new > budget > intent > timeline > slots > booked
  status      text NOT NULL DEFAULT 'New',        -- board column: New | Qualified | Viewing booked
  budget_aed  bigint,
  budget_text text,
  intent      text,                               -- Buying | Renting
  timeline    text,
  viewing_at  timestamptz,
  agent_name  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lead_messages (
  id          serial PRIMARY KEY,
  lead_id     int NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  direction   text NOT NULL,                      -- in | out
  body        text NOT NULL,
  wa_id       text UNIQUE,                        -- Meta message id; dedupes webhook retries
  at          timestamptz NOT NULL DEFAULT clock_timestamp()
);
