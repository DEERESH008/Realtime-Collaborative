import express from 'express';
import { createBoard, getMyBoards ,getBoardById ,updateBoard,deleteBoard} from '../controllers/boardController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// All routes in this file require a valid JWT
router.use(protect);

router.route('/').post(createBoard).get(getMyBoards);
router
  .route('/:id')
  .get(getBoardById)
  .put(updateBoard)
  .delete(deleteBoard);
export default router;
