import { Router } from 'express';
import { LinkController } from '../controllers/linkController.js';

const router = Router();

// GET /:code - Redirect to long URL and log analytics
router.get('/:code', LinkController.handleRedirect);

export default router;
