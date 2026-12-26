import express from 'express';
import { createBoard, getMyBoards ,getBoardById ,updateBoard,deleteBoard ,addBoardMember,reorderColumns ,updateMemberRole,
  removeBoardMember,} from '../controllers/boardController.js';
import { protect } from '../middleware/authMiddleware.js';
import { getBoardActivities ,clearBoardActivities } from '../controllers/activityController.js';

const router = express.Router();

// All routes in this file require a valid JWT
router.use(protect);

router.route('/').post(createBoard).get(getMyBoards);
router
  .route('/:id')
  .get(getBoardById)
  .put(updateBoard)
  .delete(deleteBoard);

  router.post('/:id/members', addBoardMember);
  router.patch('/:id/reorder-columns', reorderColumns);

  router
  .route('/:id/members/:userId')
  .patch(updateMemberRole)
  .delete(removeBoardMember);

 router
  .route('/:id/activities')
  .get(getBoardActivities)
  .delete(clearBoardActivities);

export default router;
