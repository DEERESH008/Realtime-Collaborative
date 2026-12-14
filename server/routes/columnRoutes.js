import express from 'express';
import { createColumn ,updateColumn ,deleteColumn} from '../controllers/columnController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);
router.post('/', createColumn);
router.route('/:id').put(updateColumn).delete(deleteColumn);

export default router;
