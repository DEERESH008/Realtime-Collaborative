import Activity from '../models/Activity.js';
import Board from '../models/Board.js';

// @desc    Get recent activity logs for a board
// @route   GET /api/boards/:id/activities
export const getBoardActivities = async (req, res) => {
  try {
    const board = await Board.findById(req.params.id);
    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    const isMember = board.members.some(
      (m) => m.user.toString() === req.user._id.toString()
    );
    if (!isMember) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const activities = await Activity.find({ boardId: req.params.id })
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(activities);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Clear all activity logs for a board (Admin only)
// @route   DELETE /api/boards/:id/activities
export const clearBoardActivities = async (req, res) => {
  try {
    const board = await Board.findById(req.params.id);
    if (!board) {
      return res.status(404).json({ message: 'Board not found' });
    }

    const member = board.members.find(
      (m) => m.user.toString() === req.user._id.toString()
    );
    if (!member || member.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied: Only admins can clear activity logs' });
    }

    await Activity.deleteMany({ boardId: req.params.id });
    res.json({ message: 'Activity log cleared' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

