import express from 'express';
import { createBoard, getMyBoards ,getBoardById} from '../controllers/boardController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// All routes in this file require a valid JWT
router.use(protect);

router.route('/').post(createBoard).get(getMyBoards);
router.route('/:id').get(getBoardById);
export default router;
