import dotenv from 'dotenv';
dotenv.config();

const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
  baseUrl: (process.env.BASE_URL || `http://localhost:${process.env.PORT || '5000'}`).replace(/\/$/, '')
};

if (!env.databaseUrl) {
  console.warn('⚠️ WARNING: DATABASE_URL is not set in environment variables!');
}

export default env;
