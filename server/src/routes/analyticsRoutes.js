import { Router } from 'express';
import { getWorkspaceAnalytics } from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/auth.js';
import { requireWorkspaceRole } from '../middleware/workspaceAuth.js';

const router = Router();

router.use(authenticate);

router.get('/workspace/:workspaceId', requireWorkspaceRole(['Owner', 'Admin', 'Member']), getWorkspaceAnalytics);

export default router;
