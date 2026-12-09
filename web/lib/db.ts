import { Pool } from "pg";

// One pool per server process; DATABASE_URL comes from .env.local
export const db = new Pool({ connectionString: process.env.DATABASE_URL });
