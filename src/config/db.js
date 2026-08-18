import pg from 'pg';
import env from './env.js';

const { Pool } = pg;

// Initialize PostgreSQL connection pool
export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: env.databaseUrl?.includes('localhost')
    ? false
    : { rejectUnauthorized: false },
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
});

/**
 * Initializes database tables, column types, and indexes.
 */
export async function initDatabase() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Create urls table if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS urls (
        id BIGSERIAL PRIMARY KEY,
        short_code VARCHAR(32) UNIQUE NOT NULL,
        long_url TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
        expires_at TIMESTAMPTZ,
        is_active BOOLEAN DEFAULT TRUE NOT NULL,
        clicks_count INTEGER DEFAULT 0 NOT NULL
      );
    `);

    // Ensure columns and sizes are up to date
    await client.query(`
      ALTER TABLE urls ALTER COLUMN short_code TYPE VARCHAR(32);
      ALTER TABLE urls ADD COLUMN IF NOT EXISTS clicks_count INTEGER DEFAULT 0 NOT NULL;
      ALTER TABLE urls ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE NOT NULL;
      ALTER TABLE urls ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
    `);

    // Create indexes on urls
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_urls_short_code ON urls(short_code);
      CREATE INDEX IF NOT EXISTS idx_urls_created_at ON urls(created_at);
    `);

    // Create clicks table if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS clicks (
        id BIGSERIAL PRIMARY KEY,
        url_id BIGINT REFERENCES urls(id) ON DELETE CASCADE NOT NULL,
        clicked_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP NOT NULL,
        referrer TEXT DEFAULT 'Direct',
        ip_address VARCHAR(45),
        user_agent TEXT
      );
    `);

    // Create indexes on clicks
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_clicks_url_id ON clicks(url_id);
      CREATE INDEX IF NOT EXISTS idx_clicks_clicked_at ON clicks(clicked_at);
      CREATE INDEX IF NOT EXISTS idx_clicks_url_id_clicked_at ON clicks(url_id, clicked_at);
    `);

    await client.query('COMMIT');
    console.log('✅ Database schema initialized successfully (urls & clicks tables ready).');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Failed to initialize database schema:', error);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Helper to execute a query with parameter bindings
 */
export async function query(text, params) {
  return pool.query(text, params);
}
