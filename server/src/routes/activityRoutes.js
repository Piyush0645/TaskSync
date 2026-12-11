import { Router } from 'express';
import { getWorkspaceActivities } from '../controllers/activityController.js';
import { authenticate } from '../middleware/auth.js';
import { requireWorkspaceRole } from '../middleware/workspaceAuth.js';

const router = Router();

router.use(authenticate);

router.get('/workspace/:workspaceId', requireWorkspaceRole(['Owner', 'Admin', 'Member']), getWorkspaceActivities);

export default router;
