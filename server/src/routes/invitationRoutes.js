import { Router } from 'express';
import {
  createInvitation,
  listWorkspaceInvitations,
  revokeInvitation,
  verifyInvitation,
  acceptInvitation,
} from '../controllers/invitationController.js';
import { authenticate } from '../middleware/auth.js';
import { requireWorkspaceRole } from '../middleware/workspaceAuth.js';

const router = Router();

// Public token verification so users can preview invite details before signing in
router.get('/verify/:token', verifyInvitation);

router.use(authenticate);

router.post('/accept/:token', acceptInvitation);
router.get('/workspace/:workspaceId', requireWorkspaceRole(['Owner', 'Admin']), listWorkspaceInvitations);
router.post('/workspace/:workspaceId', requireWorkspaceRole(['Owner', 'Admin']), createInvitation);
router.delete('/workspace/:workspaceId/:invitationId', requireWorkspaceRole(['Owner', 'Admin']), revokeInvitation);

export default router;
