import app from './app.js';
import env from './config/env.js';
import { pool, initDatabase } from './config/db.js';

async function startServer() {
  try {
    console.log('🔄 Initializing PostgreSQL connection and checking database schema...');
    await initDatabase();

    const server = app.listen(env.port, () => {
      console.log(`
🚀 URL Shortener & Analytics API Server Running!
📡 Port:        ${env.port}
🌍 Environment: ${env.nodeEnv}
🔗 Base URL:    ${env.baseUrl}
📊 Health:      ${env.baseUrl}/health
📋 API Docs:    ${env.baseUrl}/api/links
      `);
    });

    // Graceful Shutdown
    const handleShutdown = async (signal) => {
      console.log(`\n🛑 Received ${signal}. Closing HTTP server and PostgreSQL pool...`);
      server.close(async () => {
        try {
          await pool.end();
          console.log('🔌 PostgreSQL pool closed gracefully.');
          process.exit(0);
        } catch (err) {
          console.error('Error during pool closing:', err);
          process.exit(1);
        }
      });

      // Force close if taking too long
      setTimeout(() => {
        console.error('⚠️ Forcefully shutting down after timeout.');
        process.exit(1);
      }, 5000).unref();
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
