import dotenv from 'dotenv';
dotenv.config();

const databaseUrl = process.env.DATABASE_URL?.trim();

if (!databaseUrl) {
  console.error('\n❌ FATAL CONFIGURATION ERROR: DATABASE_URL environment variable is missing or empty!');
  console.error('👉 If deploying to Render, go to: Your Web Service -> Environment -> Add Environment Variable');
  console.error('👉 Key: DATABASE_URL');
  console.error('👉 Value: Your Neon PostgreSQL connection string (postgresql://...)\n');
}

const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: databaseUrl,
  baseUrl: (process.env.BASE_URL || `http://localhost:${process.env.PORT || '5000'}`).replace(/\/$/, '')
};

export default env;
