import { Router } from 'express';
import {
  createProject,
  getWorkspaceProjects,
  getProjectById,
  updateProject,
  deleteProject,
} from '../controllers/projectController.js';
import { authenticate } from '../middleware/auth.js';
import { requireWorkspaceRole } from '../middleware/workspaceAuth.js';

const router = Router();

router.use(authenticate);

router.get('/workspace/:workspaceId', requireWorkspaceRole(['Owner', 'Admin', 'Member']), getWorkspaceProjects);
router.post('/workspace/:workspaceId', requireWorkspaceRole(['Owner', 'Admin']), createProject);
router.get('/workspace/:workspaceId/:projectId', requireWorkspaceRole(['Owner', 'Admin', 'Member']), getProjectById);
router.put('/workspace/:workspaceId/:projectId', requireWorkspaceRole(['Owner', 'Admin']), updateProject);
router.delete('/workspace/:workspaceId/:projectId', requireWorkspaceRole(['Owner', 'Admin']), deleteProject);

export default router;
