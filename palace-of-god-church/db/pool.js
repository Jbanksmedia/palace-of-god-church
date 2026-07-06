const { Pool } = require('pg');

// Most hosted Postgres providers (Neon, Supabase, Railway, Render) require SSL
// but use self-signed certs, hence rejectUnauthorized: false.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false }
});

pool.on('error', (err) => {
  console.error('Unexpected Postgres pool error:', err);
});

module.exports = pool;
