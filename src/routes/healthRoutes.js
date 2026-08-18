import { Router } from 'express';
import { pool } from '../config/db.js';
import { AnalyticsController } from '../controllers/analyticsController.js';

const router = Router();

// GET /health - Health check endpoint
router.get('/health', async (req, res) => {
  const startTime = Date.now();
  try {
    const dbRes = await pool.query('SELECT NOW()');
    const latency = Date.now() - startTime;

    res.status(200).json({
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      database: {
        status: 'connected',
        serverTime: dbRes.rows[0]?.now,
        latencyMs: latency
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      database: {
        status: 'disconnected',
        error: error.message
      }
    });
  }
});

// GET /api/analytics/overview
router.get('/api/analytics/overview', AnalyticsController.getOverview);

export default router;
