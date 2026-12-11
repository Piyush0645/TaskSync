import { Router } from 'express';
import {
  createTask,
  getWorkspaceTasks,
  getMyTasks,
  getTaskById,
  updateTask,
  moveTask,
  deleteTask,
} from '../controllers/taskController.js';
import { authenticate } from '../middleware/auth.js';
import { requireWorkspaceRole } from '../middleware/workspaceAuth.js';

const router = Router();

router.use(authenticate);

router.get('/my', getMyTasks);
router.get('/workspace/:workspaceId', requireWorkspaceRole(['Owner', 'Admin', 'Member']), getWorkspaceTasks);
router.post('/workspace/:workspaceId', requireWorkspaceRole(['Owner', 'Admin', 'Member']), createTask);

router.get('/:taskId', getTaskById);
router.put('/:taskId', updateTask);
router.patch('/:taskId/move', moveTask);
router.delete('/:taskId', deleteTask);

export default router;
