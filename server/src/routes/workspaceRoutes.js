import { Router } from 'express';
import {
  createWorkspace,
  getUserWorkspaces,
  getWorkspaceById,
  updateWorkspace,
  deleteWorkspace,
  getWorkspaceMembers,
  updateMemberRole,
  removeMember,
} from '../controllers/workspaceController.js';
import { authenticate } from '../middleware/auth.js';
import { requireWorkspaceRole } from '../middleware/workspaceAuth.js';

const router = Router();

router.use(authenticate);

router.post('/', createWorkspace);
router.get('/', getUserWorkspaces);
router.get('/:workspaceId', requireWorkspaceRole(['Owner', 'Admin', 'Member']), getWorkspaceById);
router.put('/:workspaceId', requireWorkspaceRole(['Owner', 'Admin']), updateWorkspace);
router.delete('/:workspaceId', requireWorkspaceRole(['Owner']), deleteWorkspace);

router.get('/:workspaceId/members', requireWorkspaceRole(['Owner', 'Admin', 'Member']), getWorkspaceMembers);
router.put('/:workspaceId/members/:memberId/role', requireWorkspaceRole(['Owner', 'Admin']), updateMemberRole);
router.delete('/:workspaceId/members/:memberId', requireWorkspaceRole(['Owner', 'Admin', 'Member']), removeMember);

export default router;
