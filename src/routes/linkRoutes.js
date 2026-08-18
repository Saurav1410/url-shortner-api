import { Router } from 'express';
import { LinkController } from '../controllers/linkController.js';
import { AnalyticsController } from '../controllers/analyticsController.js';
import { validateCreateLink } from '../middlewares/validator.js';
import { createLinkLimiter } from '../middlewares/rateLimiter.js';

const router = Router();

// POST /api/links - Create new shortened link
router.post('/', createLinkLimiter, validateCreateLink, LinkController.createLink);

// GET /api/links - List all shortened links
router.get('/', LinkController.listLinks);

// GET /api/links/:code - Get single link metadata
router.get('/:code', LinkController.getLink);

// GET /api/links/:code/analytics - Get analytics for a specific link
router.get('/:code/analytics', AnalyticsController.getLinkAnalytics);

// DELETE /api/links/:code - Delete link and its analytics
router.delete('/:code', LinkController.deleteLink);

export default router;
