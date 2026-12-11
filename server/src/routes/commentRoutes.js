import { Router } from 'express';
import {
  getTaskComments,
  createComment,
  deleteComment,
} from '../controllers/commentController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/task/:taskId', getTaskComments);
router.post('/task/:taskId', createComment);
router.delete('/:commentId', deleteComment);

export default router;
